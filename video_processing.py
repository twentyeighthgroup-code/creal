"""Fail-closed, local video processing in an unprivileged bubblewrap sandbox.

This is a bounded synchronous processing step, not a replacement for a separately
isolated media worker, request rate limits, or keeping media software patched.
"""
import json
import math
import os
import shutil
import subprocess

MAX_DURATION = 180
MAX_DIMENSION = 4096
MAX_PIXELS = 16_000_000
MAX_OUTPUT_SIZE = 60 * 1024 * 1024


class VideoUnavailable(Exception):
    """The isolation environment or required media tools are unavailable."""


class InvalidVideo(Exception):
    """The video is invalid, unsupported, or exceeds processing limits."""


def _sandbox_prefix(workdir):
    if os.name != 'posix' or not hasattr(os, 'geteuid') or os.geteuid() == 0:
        raise VideoUnavailable('An unprivileged Linux process is required')
    bwrap = shutil.which('bwrap')
    # Only standard system paths are mounted inside the sandbox.
    if not bwrap or not all(os.path.isfile(p) and os.access(p, os.X_OK) for p in (
        '/usr/bin/ffmpeg', '/usr/bin/ffprobe', '/usr/bin/prlimit', '/usr/bin/true'
    )):
        raise VideoUnavailable('Sandbox or media tools are missing')
    return [bwrap, '--die-with-parent', '--new-session', '--unshare-all',
            '--ro-bind', '/usr', '/usr', '--ro-bind-try', '/bin', '/bin',
            '--ro-bind-try', '/lib', '/lib', '--ro-bind-try', '/lib64', '/lib64',
            '--ro-bind-try', '/etc/ld.so.cache', '/etc/ld.so.cache',
            '--dev', '/dev', '--proc', '/proc', '--tmpfs', '/tmp',
            '--bind', workdir, '/work', '--chdir', '/work', '--clearenv',
            '--setenv', 'PATH', '/usr/bin:/bin', '--',
            '/usr/bin/prlimit', '--as=2147483648', '--cpu=120',
            '--fsize=62914560', '--nproc=64', '--']


def _run(command, *, timeout, capture=False):
    try:
        return subprocess.run(command, stdin=subprocess.DEVNULL,
                              stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL, timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise VideoUnavailable('Sandbox process unavailable or timed out') from exc


def process_video(workdir, extension):
    """Read input.<extension> in workdir and write a sanitized output.mp4.

    Caller owns the private temporary workdir and must remove it afterwards.
    """
    if extension not in ('mp4', 'mov', 'webm'):
        raise InvalidVideo('Unsupported extension')
    prefix = _sandbox_prefix(workdir)
    if _run(prefix + ['/usr/bin/true'], timeout=10).returncode != 0:
        raise VideoUnavailable('Sandbox cannot start')
    # Restrict the demuxer and protocol; never let ffmpeg auto-detect playlists.
    demuxer = 'matroska' if extension == 'webm' else 'mov'
    source = '/work/input.' + extension
    probe = _run(prefix + ['/usr/bin/ffprobe', '-v', 'error', '-protocol_whitelist', 'file',
                           '-f', demuxer, '-select_streams', 'v:0', '-show_entries',
                           'format=duration:stream=codec_type,width,height', '-of', 'json', source],
                 timeout=30, capture=True)
    if probe.returncode != 0 or len(probe.stdout) > 16384:
        raise InvalidVideo('Invalid or unsupported video')
    try:
        metadata = json.loads(probe.stdout)
        streams = metadata['streams']
        duration = float(metadata['format']['duration'])
        video = streams[0]
        width, height = int(video['width']), int(video['height'])
        if (video['codec_type'] != 'video' or not math.isfinite(duration) or not 0 < duration <= MAX_DURATION
                or not 0 < width <= MAX_DIMENSION or not 0 < height <= MAX_DIMENSION
                or width * height > MAX_PIXELS):
            raise ValueError('video limits exceeded')
    except (KeyError, IndexError, TypeError, ValueError, OverflowError, json.JSONDecodeError) as exc:
        raise InvalidVideo('Invalid video metadata or limits exceeded') from exc
    output = '/work/output.mp4'
    converted = _run(prefix + ['/usr/bin/ffmpeg', '-v', 'error', '-nostdin', '-y',
                               '-threads', '2', '-filter_threads', '1',
                               '-protocol_whitelist', 'file', '-f', demuxer, '-i', source,
                               '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1',
                               '-map_chapters', '-1', '-t', str(MAX_DURATION), '-c:v', 'libx264', '-threads', '2',
                               '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart',
                               '-f', 'mp4', output], timeout=120)
    result = os.path.join(workdir, 'output.mp4')
    if converted.returncode != 0 or not os.path.isfile(result) or not 0 < os.path.getsize(result) <= MAX_OUTPUT_SIZE:
        raise InvalidVideo('Video conversion failed')
    return result

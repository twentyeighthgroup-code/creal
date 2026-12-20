"""Test fail-closed media processing without invoking host media tools."""
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import video_processing as video


def response(code=0, stdout=b''):
    return SimpleNamespace(returncode=code, stdout=stdout)


def metadata(duration=10, width=1280, height=720):
    return json.dumps({'format': {'duration': duration}, 'streams': [
        {'codec_type': 'video', 'width': width, 'height': height}]}).encode()


class VideoProcessorTest(unittest.TestCase):
    @unittest.skipUnless(os.environ.get('CREAL_RUN_MEDIA_INTEGRATION') == '1',
                         'requires explicitly enabled real sandbox and media tools')
    def test_real_sandbox_converts_bundled_demo_video(self):
        fixture = Path(__file__).resolve().parents[1] / 'static/uploads/demo_bbb.mp4'
        with tempfile.TemporaryDirectory() as workdir:
            shutil.copyfile(fixture, Path(workdir, 'input.mp4'))
            result = video.process_video(workdir, 'mp4')
            self.assertGreater(os.path.getsize(result), 0)

    @unittest.skipUnless(os.environ.get('CREAL_RUN_MEDIA_INTEGRATION') == '1',
                         'requires explicitly enabled real sandbox and media tools')
    def test_real_sandbox_does_not_expose_home_or_host_network(self):
        with tempfile.TemporaryDirectory() as workdir:
            prefix = video._sandbox_prefix(workdir)
            hidden = video._run(prefix + ['/usr/bin/test', '!', '-e', '/home'], timeout=10)
            self.assertEqual(hidden.returncode, 0)
            # The namespace has its own loopback-only network stack. Compare network namespace IDs.
            command = prefix + ['/usr/bin/readlink', '/proc/self/ns/net']
            inside = video._run(command, timeout=10, capture=True)
            self.assertEqual(inside.returncode, 0)
            self.assertNotEqual(inside.stdout.decode().strip(), os.readlink('/proc/self/ns/net'))

    @unittest.skipUnless(os.environ.get('CREAL_RUN_MEDIA_INTEGRATION') == '1',
                         'requires explicitly enabled real sandbox and media tools')
    def test_real_sandbox_rejects_invalid_media(self):
        with tempfile.TemporaryDirectory() as workdir:
            Path(workdir, 'input.mp4').write_bytes(b'not really a video')
            with self.assertRaises(video.InvalidVideo):
                video.process_video(workdir, 'mp4')
            self.assertFalse(Path(workdir, 'output.mp4').exists())

    @unittest.skipUnless(os.environ.get('CREAL_RUN_MEDIA_INTEGRATION') == '1',
                         'requires explicitly enabled real sandbox and media tools')
    def test_real_sandbox_converts_each_supported_container(self):
        with tempfile.TemporaryDirectory() as workdir:
            for extension, codec in [('mp4', 'libx264'), ('mov', 'libx264'), ('webm', 'libvpx')]:
                with self.subTest(extension=extension):
                    source = Path(workdir, 'input.' + extension)
                    subprocess.run(['/usr/bin/ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
                                    'color=size=64x64:rate=5:color=blue', '-t', '1', '-c:v', codec,
                                    '-y', str(source)], check=True, timeout=30)
                    result = video.process_video(workdir, extension)
                    probe = subprocess.run(['/usr/bin/ffprobe', '-v', 'error', '-select_streams', 'v:0',
                                            '-show_entries', 'stream=codec_name', '-of', 'json', result],
                                           check=True, capture_output=True, timeout=30)
                    self.assertEqual(json.loads(probe.stdout)['streams'][0]['codec_name'], 'h264')
                    Path(result).unlink()

    def test_missing_sandbox_fails_closed(self):
        with patch.object(video.os, 'geteuid', return_value=1000), patch.object(video.shutil, 'which', return_value=None):
            with self.assertRaises(video.VideoUnavailable):
                video.process_video('/tmp/unused', 'mp4')

    def test_sandbox_failure_does_not_probe_or_convert(self):
        with patch.object(video, '_sandbox_prefix', return_value=['sandbox']), patch.object(video, '_run', return_value=response(1)) as run:
            with self.assertRaises(video.VideoUnavailable):
                video.process_video('/tmp/unused', 'mp4')
            self.assertEqual(run.call_count, 1)

    def test_invalid_probe_and_limits_are_rejected_before_conversion(self):
        for result in [response(1), response(stdout=b'not json'), response(stdout=metadata(duration=181)),
                       response(stdout=metadata(width=4097)), response(stdout=metadata(duration='NaN'))]:
            with self.subTest(result=result), patch.object(video, '_sandbox_prefix', return_value=['sandbox']), \
                    patch.object(video, '_run', side_effect=[response(), result]) as run:
                with self.assertRaises(video.InvalidVideo):
                    video.process_video('/tmp/unused', 'mp4')
                self.assertEqual(run.call_count, 2)

    def test_success_restricts_demuxer_and_strips_metadata(self):
        with tempfile.TemporaryDirectory() as workdir:
            commands = []
            def run(command, **kwargs):
                commands.append(command)
                if '/usr/bin/ffprobe' in command:
                    return response(stdout=metadata())
                if '/usr/bin/ffmpeg' in command:
                    Path(workdir, 'output.mp4').write_bytes(b'converted')
                return response()
            with patch.object(video, '_sandbox_prefix', return_value=['sandbox']), patch.object(video, '_run', side_effect=run):
                result = video.process_video(workdir, 'webm')
            self.assertTrue(os.path.isfile(result))
            self.assertIn('matroska', commands[1])
            self.assertIn('-map_metadata', commands[2])
            self.assertIn('-protocol_whitelist', commands[2])
            self.assertIn('-t', commands[2])

    def test_missing_or_failed_output_is_not_accepted(self):
        with tempfile.TemporaryDirectory() as workdir, patch.object(video, '_sandbox_prefix', return_value=['sandbox']), \
                patch.object(video, '_run', side_effect=[response(), response(stdout=metadata()), response()]):
            with self.assertRaises(video.InvalidVideo):
                video.process_video(workdir, 'mp4')


if __name__ == '__main__':
    unittest.main()

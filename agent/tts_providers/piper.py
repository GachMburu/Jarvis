"""Piper TTS provider for Jarvis.

Implements text-to-speech synthesis using Piper TTS (https://github.com/rhasspy/piper).
Falls back gracefully if piper-tts is not installed.
"""
from __future__ import annotations

import wave
import os
import io
import logging
from typing import Any, Dict, List, Optional

from agent.tts_provider import TTSProvider, DEFAULT_OUTPUT_FORMAT

logger = logging.getLogger(__name__)


class PiperTTSProvider(TTSProvider):
    def __init__(self):
        self._piper = None
        self._model = None
        self._voices = None
        self._available = self._check_availability()

    def _check_availability(self) -> bool:
        """Check if piper-tts SDK is available."""
        try:
            import piper
            self._piper = piper
            return True
        except ImportError:
            logger.debug("piper-tts not installed — TTS will be silent")
            return False

    @property
    def name(self) -> str:
        return "piper"

    def is_available(self) -> bool:
        return self._available

    def list_voices(self) -> List[Dict[str, Any]]:
        """List available Piper voices."""
        if not self._available:
            return [{"id": "silent", "display": "Silent (piper-tts not installed)"}]
        
        # Return common Piper voices
        return [
            {"id": "en_US-amy-medium", "display": "Amy (English US, Female)"},
            {"id": "en_US-ryan-medium", "display": "Ryan (English US, Male)"},
            {"id": "en_GB-jenny_dioco-medium", "display": "Jenny (English GB, Female)"},
        ]

    def synthesize(
        self,
        text: str,
        output_path: str,
        *,
        voice: Optional[str] = None,
        model: Optional[str] = None,
        speed: Optional[float] = None,
        format: str = DEFAULT_OUTPUT_FORMAT,
        **extra: Any,
    ) -> str:
        """Synthesize text to audio using Piper.
        
        Args:
            text: Text to synthesize
            output_path: Path where to save audio file
            voice: Voice ID (default: en_US-amy-medium)
            model: Model path (auto-downloaded if not provided)
            speed: Speech speed (0.5-2.0, default 1.0)
            format: Output format (currently always WAV)
            **extra: Additional provider-specific options
            
        Returns:
            Path to the output audio file
        """
        os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
        
        # If piper is not available, write silent WAV as fallback
        if not self._available:
            return self._write_silent_wav(output_path)
        
        try:
            # Set defaults
            voice = voice or "en_US-amy-medium"
            speed = speed or 1.0
            
            # Try to synthesize with piper
            try:
                import asyncio
                from piper.voice import PiperVoice
                from piper.download import ensure_voice_exists, get_voices_dir
                
                voices_dir = get_voices_dir()
                os.makedirs(voices_dir, exist_ok=True)
                
                # Download voice model if needed
                logger.debug(f"Ensuring voice model: {voice}")
                voice_dir = ensure_voice_exists(voice, voices_dir=voices_dir)
                
                # Load voice and synthesize
                logger.debug(f"Synthesizing with {voice}")
                piper_voice = PiperVoice.load(str(voice_dir), use_cuda=False)
                
                # Create audio output
                audio_bytes = io.BytesIO()
                
                # Synthesize text
                synthesize_fn = piper_voice.synthesize(
                    text,
                    speaker=None,
                    length_scale=1.0 / speed,  # Piper uses length_scale (inverse of speed)
                )
                
                # Write WAV file from synthesized audio
                with wave.open(output_path, "wb") as wav_file:
                    wav_file.setnchannels(piper_voice.synthesizer.config.audio.channels)
                    wav_file.setsampwidth(2)  # 16-bit
                    wav_file.setframerate(piper_voice.synthesizer.config.audio.sample_rate)
                    
                    for audio_bytes_chunk in synthesize_fn:
                        wav_file.writeframesraw(audio_bytes_chunk)
                
                logger.info(f"Synthesized {len(text)} chars to {output_path}")
                return output_path
                
            except ImportError as ie:
                logger.warning(f"piper SDK import failed ({ie}) — using silent fallback")
                return self._write_silent_wav(output_path)
            except Exception as e:
                logger.warning(f"Piper synthesis failed ({e}) — using silent fallback")
                return self._write_silent_wav(output_path)
                
        except Exception as e:
            logger.exception(f"TTS synthesis exception: {e}")
            return self._write_silent_wav(output_path)

    @staticmethod
    def _write_silent_wav(output_path: str, duration_s: float = 0.5) -> str:
        """Write a silent WAV file as fallback."""
        n_channels = 1
        sampwidth = 2
        framerate = 16000
        n_frames = int(framerate * duration_s)
        
        with wave.open(output_path, "wb") as wf:
            wf.setnchannels(n_channels)
            wf.setsampwidth(sampwidth)
            wf.setframerate(framerate)
            wf.writeframes(b"\x00" * n_frames * n_channels * sampwidth)
        
        logger.debug(f"Wrote silent WAV to {output_path}")
        return output_path

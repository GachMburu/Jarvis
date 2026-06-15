"""Jarvis start command — launch the web gateway + agent."""

import argparse
import sys
import threading
import time
from pathlib import Path

import logging

logger = logging.getLogger(__name__)


def cmd_start(args: argparse.Namespace) -> None:
    """Start the Jarvis web gateway and agent loop.
    
    This is the primary entry point for users. It:
      1. Launches the web gateway on --port (default 8765)
      2. Starts the interactive agent loop
      3. Handles graceful shutdown on Ctrl-C
    """
    port = args.port
    dev_mode = args.dev_mode
    no_tts = args.no_tts
    no_camera = args.no_camera

    # Set environment flags for TTS/camera permissions
    if no_tts:
        import os
        os.environ["JARVIS_NO_TTS"] = "1"
    if no_camera:
        import os
        os.environ["JARVIS_NO_CAMERA"] = "1"

    logger.info(f"Starting Jarvis Web Gateway on port {port}...")

    # Start the web gateway in a background thread
    try:
        # Import here to avoid circular dependencies
        from gateway.web_gateway import run as _run_web_gateway
        
        # Launch web gateway in background thread
        def _run():
            _run_web_gateway(port=port, host="127.0.0.1")
        
        thread = threading.Thread(
            target=_run,
            daemon=False,
            name="jarvis-web-gateway",
        )
        thread.start()
        
        # Give the gateway time to start
        time.sleep(1)
        
        # Print connection info
        host = "127.0.0.1"
        print(f"\n✓ Jarvis Web Gateway running at http://{host}:{port}")
        print("  Press Ctrl-C to stop\n")
        
        # Keep the main thread alive
        try:
            while thread.is_alive():
                thread.join(timeout=0.5)
        except KeyboardInterrupt:
            print("\n\nShutting down...")
            sys.exit(0)
            
    except Exception as e:
        logger.exception(f"Failed to start web gateway: {e}")
        sys.exit(1)


def build_start_parser(subparsers: argparse._SubParsersAction) -> argparse.ArgumentParser:
    """Build the 'start' subcommand parser."""
    parser = subparsers.add_parser(
        "start",
        help="Launch the Jarvis web gateway",
        description=(
            "Start the Jarvis web gateway on the specified port. "
            "The gateway provides a complete web UI for chat, tool management, "
            "and configuration. Connect via http://localhost:PORT in your browser."
        ),
    )
    
    parser.add_argument(
        "--port",
        type=int,
        default=8765,
        help="Port for web gateway (default: 8765)",
    )
    
    parser.add_argument(
        "--dev-mode",
        action="store_true",
        help="Enable development mode (auto-reload, verbose logging)",
    )
    
    parser.add_argument(
        "--no-tts",
        action="store_true",
        help="Disable text-to-speech (Systems Online greeting, voice synthesis)",
    )
    
    parser.add_argument(
        "--no-camera",
        action="store_true",
        help="Disable camera input (vision tools won't access /dev/video0)",
    )
    
    parser.set_defaults(func=cmd_start)
    return parser

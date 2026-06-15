"""Device Pairing - MCP Server registration and management.

This module handles device registration, pairing tokens, and device control.
External devices (exe/deb installers acting as MCP servers) register here
and receive credentials to communicate with the Jarvis agent.
"""

import json
import logging
import secrets
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, Optional, Any

from hermes_constants import get_hermes_home

logger = logging.getLogger(__name__)

_DEVICES: Dict[str, Dict[str, Any]] = {}
_DEVICES_FILE = get_hermes_home() / "devices.json"


def _load_devices() -> Dict[str, Dict[str, Any]]:
    """Load device registry from disk."""
    global _DEVICES
    if _DEVICES_FILE.exists():
        try:
            with open(_DEVICES_FILE) as f:
                _DEVICES = json.load(f)
            logger.debug(f"Loaded {len(_DEVICES)} devices from {_DEVICES_FILE}")
        except Exception as e:
            logger.warning(f"Failed to load devices: {e}")
            _DEVICES = {}
    return _DEVICES


def _save_devices() -> None:
    """Persist device registry to disk."""
    try:
        _DEVICES_FILE.parent.mkdir(parents=True, exist_ok=True)
        with open(_DEVICES_FILE, "w") as f:
            json.dump(_DEVICES, f, indent=2, default=str)
        logger.debug(f"Saved {len(_DEVICES)} devices to {_DEVICES_FILE}")
    except Exception as e:
        logger.error(f"Failed to save devices: {e}")


def register_device(
    device_name: str,
    device_type: str = "mcp_server",
    capabilities: Optional[list] = None,
) -> Dict[str, str]:
    """Register a new device and return pairing credentials."""
    _load_devices()
    
    device_id = str(uuid.uuid4())
    pairing_token = secrets.token_urlsafe(32)
    
    device_info = {
        "device_id": device_id,
        "device_name": device_name,
        "device_type": device_type,
        "capabilities": capabilities or [],
        "pairing_token": pairing_token,
        "pairing_token_expires": (datetime.utcnow() + timedelta(hours=24)).isoformat(),
        "registered_at": datetime.utcnow().isoformat(),
        "status": "pending_activation",
        "last_seen": None,
        "metadata": {},
    }
    
    _DEVICES[device_id] = device_info
    _save_devices()
    
    logger.info(f"Registered device: {device_name} ({device_id})")
    
    return {
        "device_id": device_id,
        "pairing_token": pairing_token,
        "registration_url": f"ws://localhost:8765/api/devices/{device_id}/connect",
    }


def activate_device(device_id: str, pairing_token: str) -> bool:
    """Activate a device after it proves ownership of the pairing token."""
    _load_devices()
    
    if device_id not in _DEVICES:
        logger.warning(f"Activation failed: device {device_id} not found")
        return False
    
    device = _DEVICES[device_id]
    
    if device["pairing_token_expires"]:
        expires = datetime.fromisoformat(device["pairing_token_expires"])
        if datetime.utcnow() > expires:
            logger.warning(f"Activation failed: pairing token expired for {device_id}")
            return False
    
    if device["pairing_token"] != pairing_token:
        logger.warning(f"Activation failed: invalid pairing token for {device_id}")
        return False
    
    device["status"] = "active"
    device["pairing_token"] = None
    device["last_seen"] = datetime.utcnow().isoformat()
    _save_devices()
    
    logger.info(f"Activated device: {device.get('device_name')} ({device_id})")
    return True


def get_device(device_id: str) -> Optional[Dict[str, Any]]:
    """Get device information."""
    _load_devices()
    return _DEVICES.get(device_id)


def list_devices(status: Optional[str] = None) -> list:
    """List all registered devices, optionally filtered by status."""
    _load_devices()
    devices = list(_DEVICES.values())
    if status:
        devices = [d for d in devices if d.get("status") == status]
    return devices


def update_device_status(device_id: str, status: str, metadata: Optional[dict] = None) -> bool:
    """Update device status (heartbeat, last seen, etc.)."""
    _load_devices()
    if device_id not in _DEVICES:
        return False
    device = _DEVICES[device_id]
    device["status"] = status
    device["last_seen"] = datetime.utcnow().isoformat()
    if metadata:
        device["metadata"].update(metadata)
    _save_devices()
    return True


def revoke_device(device_id: str) -> bool:
    """Revoke/disconnect a device."""
    _load_devices()
    if device_id not in _DEVICES:
        return False
    device = _DEVICES[device_id]
    device["status"] = "revoked"
    device["last_seen"] = datetime.utcnow().isoformat()
    _save_devices()
    logger.info(f"Revoked device: {device.get('device_name')} ({device_id})")
    return True


def delete_device(device_id: str) -> bool:
    """Permanently delete a device."""
    _load_devices()
    if device_id not in _DEVICES:
        return False
    device_name = _DEVICES[device_id].get("device_name")
    del _DEVICES[device_id]
    _save_devices()
    logger.info(f"Deleted device: {device_name} ({device_id})")
    return True

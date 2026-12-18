"""Seasonal Effects: holiday and weather animations on your Home Assistant dashboards."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url, remove_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .const import BROWSER_MOD_DOMAIN, DOMAIN, FRONTEND_URL, TOGGLES
from .manager import EffectsManager

PLATFORMS = [Platform.BINARY_SENSOR, Platform.SELECT, Platform.SENSOR, Platform.SWITCH]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type SeasonalEffectsConfigEntry = ConfigEntry[EffectsManager]

_DATA_STATIC = f"{DOMAIN}_static"
_DATA_JS_URL = f"{DOMAIN}_js_url"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the websocket command once."""
    websocket_api.async_register_command(hass, ws_config)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: SeasonalEffectsConfigEntry) -> bool:
    """Set up the effects from a config entry."""
    manager = EffectsManager(hass, entry)
    entry.runtime_data = manager

    # 0.1.0b3 had a snow switch; the snow select replaces it.
    registry = er.async_get(hass)
    if old := registry.async_get_entity_id("switch", DOMAIN, f"{entry.entry_id}_snow"):
        registry.async_remove(old)

    if not hass.data.get(_DATA_STATIC):
        path = Path(__file__).parent / "frontend" / "seasonal-effects.js"
        await hass.http.async_register_static_paths(
            [StaticPathConfig(FRONTEND_URL, str(path), True)]
        )
        hass.data[_DATA_STATIC] = True
    integration = await async_get_integration(hass, DOMAIN)
    url = f"{FRONTEND_URL}?v={integration.version}"
    add_extra_js_url(hass, url)
    hass.data[_DATA_JS_URL] = url

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    manager.async_start()
    entry.async_on_unload(manager.async_stop)
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: SeasonalEffectsConfigEntry) -> bool:
    """Unload a config entry."""
    if url := hass.data.pop(_DATA_JS_URL, None):
        remove_extra_js_url(hass, url)
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def _async_options_updated(hass: HomeAssistant, entry: SeasonalEffectsConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/config"})
@callback
def ws_config(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Tell the frontend whether this user gets effects, which entity to follow, and where."""
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        connection.send_result(msg["id"], {"active": False})
        return
    entry = entries[0]
    manager: EffectsManager = entry.runtime_data
    users = manager.users
    registry = er.async_get(hass)

    def find(platform: str, key: str) -> str | None:
        return registry.async_get_entity_id(platform, DOMAIN, f"{entry.entry_id}_{key}")

    entity_id = find("sensor", "theme")
    # For the settings card: every entity of the integration, by role.
    entities = {
        "theme": entity_id,
        "theme_mode": find("select", "theme_mode"),
        "snow_mode": find("select", "snow_mode"),
        "snow_sensor": find("binary_sensor", "snow"),
        "effects": find("switch", "effects"),
        **{key: find("switch", key) for key in TOGGLES},
    }
    connection.send_result(
        msg["id"],
        {
            "active": entity_id is not None
            and (not users or connection.user.id in users),
            "entity_id": entity_id,
            "entities": entities,
            "configured": manager.configured,
            "country": manager.country,
            "dashboards": manager.dashboards,
            # Without Browser Mod nobody has a browser id: then the list would hide everything.
            "browsers": manager.browsers
            if BROWSER_MOD_DOMAIN in hass.config.components
            else [],
        },
    )

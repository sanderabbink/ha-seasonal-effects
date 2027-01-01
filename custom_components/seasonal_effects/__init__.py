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
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from .const import (
    ATTR_BROWSERS,
    ATTR_EFFECT,
    ATTR_PASSER_BY,
    ALL_THEMES,
    BROWSER_MOD_DOMAIN,
    CARNIVAL_STYLES,
    CONF_BIRTHDAY_CALENDAR,
    CONF_CARNIVAL_STYLE,
    CONF_COUNTDOWN,
    CONF_COUNTRY,
    CONF_PER_HOUR,
    CONF_THEMES,
    CONF_VACUUM_STYLE,
    COUNTRIES,
    COUNTRY_BE,
    COUNTRY_NL,
    COUNTRY_THEMES,
    DEFAULT_CARNIVAL_STYLE,
    DEFAULT_SCHEDULE,
    DEFAULT_VACUUM_STYLE,
    DOMAIN,
    FRONTEND_URL,
    MAX_PER_HOUR,
    PASSERS_BY,
    PLAY_EFFECTS,
    SECTION_BIRTHDAY,
    SECTION_HOME,
    SECTION_SCHEDULE,
    SERVICE_PLAY,
    THEME_FLEMISH_DAY,
    TOGGLES,
    VACUUM_STYLES,
)
from .manager import EffectsManager

PLATFORMS = [Platform.BINARY_SENSOR, Platform.SELECT, Platform.SENSOR, Platform.SWITCH]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type SeasonalEffectsConfigEntry = ConfigEntry[EffectsManager]

_DATA_STATIC = f"{DOMAIN}_static"
_DATA_JS_URL = f"{DOMAIN}_js_url"
# Screens listening for the play action: one callback per websocket subscription.
_DATA_LISTENERS = f"{DOMAIN}_listeners"

PLAY_SCHEMA = vol.Schema(
    {
        vol.Required(ATTR_EFFECT): vol.In(PLAY_EFFECTS),
        vol.Optional(ATTR_PASSER_BY): vol.In(PASSERS_BY),
        vol.Optional(ATTR_BROWSERS, default=[]): vol.All(cv.ensure_list, [cv.string]),
    }
)

# What the settings card may send: only the passers-by and values that change.
_TIME = vol.Match(r"^([01]\d|2[0-3]):[0-5]\d$")
SCHEDULE_SCHEMA = vol.Schema(
    {
        vol.Optional(key): {
            vol.Optional(name): vol.All(
                int, vol.Range(min=min(1, defaults[CONF_PER_HOUR]), max=MAX_PER_HOUR)
            )
            if name == CONF_PER_HOUR
            else _TIME
            for name in defaults
        }
        for key, defaults in DEFAULT_SCHEDULE.items()
    }
)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the websocket commands and the play action once."""
    websocket_api.async_register_command(hass, ws_config)
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_set_options)
    hass.data[_DATA_LISTENERS] = set()

    async def play(call: ServiceCall) -> None:
        """Send an effect to every screen that listens; the screens apply their own checks."""
        if call.data[ATTR_EFFECT] == "pass_by" and ATTR_PASSER_BY not in call.data:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="passer_by_needed"
            )
        message = {
            "effect": call.data[ATTR_EFFECT],
            "passer_by": call.data.get(ATTR_PASSER_BY),
            "browsers": call.data[ATTR_BROWSERS],
        }
        for listener in list(hass.data[_DATA_LISTENERS]):
            listener(message)

    hass.services.async_register(DOMAIN, SERVICE_PLAY, play, schema=PLAY_SCHEMA)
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


async def async_migrate_entry(hass: HomeAssistant, entry: SeasonalEffectsConfigEntry) -> bool:
    """Turn on themes that came later, so a Belgian setup gets the Flemish Community Day."""
    if entry.version > 1:
        return False
    if entry.minor_version < 2:
        options = dict(entry.options)
        themes = options.get(CONF_THEMES)
        if options.get(CONF_COUNTRY) == COUNTRY_BE and themes is not None and THEME_FLEMISH_DAY not in themes:
            options[CONF_THEMES] = [*themes, THEME_FLEMISH_DAY]
        hass.config_entries.async_update_entry(entry, options=options, minor_version=2)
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
        "next_theme": find("sensor", "next_theme"),
        "next_birthday": find("sensor", "next_birthday"),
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
            # For the settings card: what can be changed there, and whether this user may.
            "admin": connection.user.is_admin,
            "settings": _settings(manager),
            "country": manager.country,
            # New Year's countdown runs on Home Assistant's clock, not on the tablet's own.
            "now": dt_util.utcnow().isoformat(),
            "time_zone": hass.config.time_zone,
            "countdown": manager.countdown,
            "dashboards": manager.dashboards,
            # Without Browser Mod nobody has a browser id: then the list would hide everything.
            "browsers": manager.browsers
            if BROWSER_MOD_DOMAIN in hass.config.components
            else [],
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def ws_subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Pass the play action on to this screen.

    An own subscription, because Home Assistant only lets admins subscribe to custom events,
    and a wall tablet usually has a user of its own.
    """
    user_id = connection.user.id

    @callback
    def forward(message: dict[str, Any]) -> None:
        entries = hass.config_entries.async_loaded_entries(DOMAIN)
        if not entries:
            return
        users = entries[0].runtime_data.users
        if users and user_id not in users:
            return
        connection.send_message(websocket_api.event_message(msg["id"], message))

    listeners: set = hass.data[_DATA_LISTENERS]
    listeners.add(forward)

    @callback
    def unsubscribe() -> None:
        listeners.discard(forward)

    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])


def _settings(manager: EffectsManager) -> dict[str, Any]:
    """The options the settings card can change."""
    opts = manager.options
    country = opts.get(CONF_COUNTRY, COUNTRY_NL)
    available = COUNTRY_THEMES.get(country, COUNTRY_THEMES[COUNTRY_NL])
    return {
        "country": country,
        "countries": list(COUNTRIES),
        "available_themes": list(available),
        "themes": [t for t in opts.get(CONF_THEMES, available) if t in available],
        "countdown": bool(opts.get(CONF_COUNTDOWN, True)),
        "carnival_style": opts.get(CONF_CARNIVAL_STYLE, DEFAULT_CARNIVAL_STYLE),
        "carnival_styles": list(CARNIVAL_STYLES),
        "vacuum_style": (opts.get(SECTION_HOME) or {}).get(CONF_VACUUM_STYLE, DEFAULT_VACUUM_STYLE),
        "vacuum_styles": list(VACUUM_STYLES),
        "birthday_calendars": manager.calendars,
        "schedule": manager.schedule,
    }


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/set_options",
        vol.Optional("country"): vol.In(COUNTRIES),
        vol.Optional("themes"): [vol.In(ALL_THEMES)],
        vol.Optional("countdown"): bool,
        vol.Optional("carnival_style"): vol.In(CARNIVAL_STYLES),
        vol.Optional("vacuum_style"): vol.In(VACUUM_STYLES),
        vol.Optional("birthday_calendars"): [cv.entity_domain("calendar")],
        vol.Optional("schedule"): SCHEDULE_SCHEMA,
    }
)
@websocket_api.require_admin
@callback
def ws_set_options(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Change options from the settings card. Only for admins, like the options screen."""
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        connection.send_error(msg["id"], "not_found", "Seasonal Effects is not set up")
        return
    entry = entries[0]
    opts = dict(entry.options)
    if "country" in msg and msg["country"] != opts.get(CONF_COUNTRY, COUNTRY_NL):
        opts[CONF_COUNTRY] = msg["country"]
        # Another country has other themes: start with all of them, unless the card sends a list.
        opts[CONF_THEMES] = list(COUNTRY_THEMES[msg["country"]])
    if "themes" in msg:
        opts[CONF_THEMES] = msg["themes"]
    if "countdown" in msg:
        opts[CONF_COUNTDOWN] = msg["countdown"]
    if "carnival_style" in msg:
        opts[CONF_CARNIVAL_STYLE] = msg["carnival_style"]
    if "vacuum_style" in msg:
        opts[SECTION_HOME] = {**(opts.get(SECTION_HOME) or {}), CONF_VACUUM_STYLE: msg["vacuum_style"]}
    if "birthday_calendars" in msg:
        opts[SECTION_BIRTHDAY] = {
            **(opts.get(SECTION_BIRTHDAY) or {}),
            CONF_BIRTHDAY_CALENDAR: msg["birthday_calendars"],
        }
    if "schedule" in msg:
        current = dict(opts.get(SECTION_SCHEDULE) or {})
        for key, values in msg["schedule"].items():
            current[key] = {**(current.get(key) or {}), **values}
        opts[SECTION_SCHEDULE] = current
    # Saving reloads the entry (the update listener), so everything follows at once.
    hass.config_entries.async_update_entry(entry, options=opts)
    connection.send_result(msg["id"], {"ok": True})

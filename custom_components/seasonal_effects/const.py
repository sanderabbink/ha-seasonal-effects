"""Constants for Seasonal Effects."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "seasonal_effects"

FRONTEND_URL: Final = "/seasonal_effects/seasonal-effects.js"

# Options (top level)
CONF_COUNTRY: Final = "country"
CONF_USERS: Final = "users"
CONF_THEMES: Final = "themes"
CONF_DASHBOARDS: Final = "dashboards"
CONF_BROWSERS: Final = "browsers"

BROWSER_MOD_DOMAIN: Final = "browser_mod"

# Sections in the options flow
SECTION_WEATHER: Final = "weather"
SECTION_HOME: Final = "home"
SECTION_BIRTHDAY: Final = "birthday"
SECTION_SCHEDULE: Final = "schedule"

# Weather section
CONF_WEATHER_ENTITY: Final = "weather_entity"
CONF_TEMPERATURE_ENTITY: Final = "temperature_entity"
CONF_SNOW_ON_BELOW: Final = "snow_on_below"
CONF_SNOW_OFF_ABOVE: Final = "snow_off_above"
CONF_LEAVES_WIND: Final = "leaves_wind"

# Home section
CONF_WASTE_ENTITY: Final = "waste_entity"
CONF_WASTE_TOMORROW_ENTITY: Final = "waste_tomorrow_entity"
CONF_PACKAGE_ENTITY: Final = "package_entity"
CONF_MAIL_ENTITY: Final = "mail_entity"
CONF_VACUUM_STYLE: Final = "vacuum_style"
CONF_COUNTDOWN: Final = "countdown"

# The play action: effects an automation can show once on the screens.
SERVICE_PLAY: Final = "play"
ATTR_EFFECT: Final = "effect"
ATTR_PASSER_BY: Final = "passer_by"
ATTR_BROWSERS: Final = "browsers"
PLAY_EFFECTS: Final = ["fireworks", "confetti", "santa", "snow_burst", "countdown", "pass_by"]
PASSERS_BY: Final = [
    "waste", "waste_tomorrow", "package", "mail", "vacuum", "ice_cream", "bedtime", "carnival"
]
CONF_CARNIVAL_STYLE: Final = "carnival_style"
# Looks to choose from for some passers-by; "mixed" picks another one each time.
STYLE_MIXED: Final = "mixed"
VACUUM_STYLES: Final = ["disc", "face", "cat", STYLE_MIXED]
CARNIVAL_STYLES: Final = ["head", "dancers", "band", STYLE_MIXED]
DEFAULT_VACUUM_STYLE: Final = "disc"
DEFAULT_CARNIVAL_STYLE: Final = "dancers"
CONF_VACUUM_ENTITIES: Final = "vacuum_entities"
CONF_ICE_CREAM_ABOVE: Final = "ice_cream_above"
CONF_BEDTIME_ENTITY: Final = "bedtime_entity"
CONF_TREE_LIGHT_ENTITY: Final = "tree_light_entity"

# Schedule section: per passer-by between which times it comes by, and about how often per hour.
# The same time twice means all day; an end before the start runs past midnight.
CONF_FROM: Final = "from"
CONF_TO: Final = "to"
CONF_PER_HOUR: Final = "per_hour"
MAX_PER_HOUR: Final = 30
DEFAULT_SCHEDULE: Final[dict[str, dict[str, str | int]]] = {
    "waste": {CONF_FROM: "06:30", CONF_TO: "12:00", CONF_PER_HOUR: 2},
    "waste_tomorrow": {CONF_FROM: "17:00", CONF_TO: "22:00", CONF_PER_HOUR: 2},
    "package": {CONF_FROM: "08:00", CONF_TO: "21:00", CONF_PER_HOUR: 1},
    "mail": {CONF_FROM: "08:00", CONF_TO: "18:00", CONF_PER_HOUR: 1},
    "vacuum": {CONF_FROM: "00:00", CONF_TO: "00:00", CONF_PER_HOUR: 25},
    "ice_cream": {CONF_FROM: "11:00", CONF_TO: "20:00", CONF_PER_HOUR: 2},
    # Santa, the Easter bunny and the like: only how often. 0 leaves it to the theme.
    "holiday": {CONF_PER_HOUR: 0},
}

# Birthday section
CONF_BIRTHDAY_CALENDAR: Final = "birthday_calendar"
CONF_BIRTHDAY_KEYWORD: Final = "birthday_keyword"

COUNTRY_NL: Final = "nl"
COUNTRY_BE: Final = "be"
COUNTRY_DE: Final = "de"
COUNTRY_GENERIC: Final = "generic"
COUNTRIES: Final = [COUNTRY_NL, COUNTRY_BE, COUNTRY_DE, COUNTRY_GENERIC]

# Themes. The keys are also the states of the theme sensor and the names the frontend draws.
THEME_NONE: Final = "none"
THEME_NEW_YEAR: Final = "new_year"
THEME_BIRTHDAY: Final = "birthday"
THEME_SINTERKLAAS: Final = "sinterklaas"
THEME_CHRISTMAS: Final = "christmas"
THEME_KINGS_DAY: Final = "kings_day"
THEME_EASTER: Final = "easter"
THEME_CARNIVAL: Final = "carnival"
THEME_VALENTINE: Final = "valentine"
THEME_LIBERATION_DAY: Final = "liberation_day"
THEME_FLEMISH_DAY: Final = "flemish_day"
THEME_MOTHERS_DAY: Final = "mothers_day"
THEME_FATHERS_DAY: Final = "fathers_day"
THEME_HALLOWEEN: Final = "halloween"
THEME_ST_MARTIN: Final = "st_martin"

ALL_THEMES: Final = [
    THEME_NEW_YEAR,
    THEME_BIRTHDAY,
    THEME_SINTERKLAAS,
    THEME_CHRISTMAS,
    THEME_KINGS_DAY,
    THEME_EASTER,
    THEME_CARNIVAL,
    THEME_VALENTINE,
    THEME_LIBERATION_DAY,
    THEME_FLEMISH_DAY,
    THEME_MOTHERS_DAY,
    THEME_FATHERS_DAY,
    THEME_HALLOWEEN,
    THEME_ST_MARTIN,
]

# Which themes exist per country.
COUNTRY_THEMES: Final = {
    COUNTRY_NL: [t for t in ALL_THEMES if t != THEME_FLEMISH_DAY],
    COUNTRY_BE: [
        THEME_NEW_YEAR,
        THEME_BIRTHDAY,
        THEME_SINTERKLAAS,
        THEME_CHRISTMAS,
        THEME_EASTER,
        THEME_CARNIVAL,
        THEME_VALENTINE,
        THEME_FLEMISH_DAY,
        THEME_MOTHERS_DAY,
        THEME_FATHERS_DAY,
        THEME_HALLOWEEN,
        THEME_ST_MARTIN,
    ],
    COUNTRY_DE: [
        THEME_NEW_YEAR,
        THEME_BIRTHDAY,
        THEME_SINTERKLAAS,
        THEME_CHRISTMAS,
        THEME_EASTER,
        THEME_CARNIVAL,
        THEME_VALENTINE,
        THEME_MOTHERS_DAY,
        THEME_FATHERS_DAY,
        THEME_HALLOWEEN,
        THEME_ST_MARTIN,
    ],
    COUNTRY_GENERIC: [
        THEME_NEW_YEAR,
        THEME_BIRTHDAY,
        THEME_CHRISTMAS,
        THEME_EASTER,
        THEME_VALENTINE,
        THEME_HALLOWEEN,
    ],
}

# Weather effects
WEATHER_NONE: Final = "none"
WEATHER_RAIN: Final = "rain"
WEATHER_THUNDER: Final = "thunder"
WEATHER_LEAVES: Final = "leaves"

SNOWY_CONDITIONS: Final = ("snowy", "snowy-rainy", "hail")
RAIN_CONDITIONS: Final = ("rainy", "pouring", "snowy-rainy")
THUNDER_CONDITIONS: Final = ("lightning", "lightning-rainy")

DEFAULT_SNOW_ON_BELOW: Final = 4.0
DEFAULT_SNOW_OFF_ABOVE: Final = 6.0
DEFAULT_LEAVES_WIND: Final = 30.0
DEFAULT_ICE_CREAM_ABOVE: Final = 25.0

SIGNAL_UPDATE: Final = f"{DOMAIN}_update"

# Snow: follow the weather, or always on / off.
SNOW_AUTOMATIC: Final = "automatic"
SNOW_ON: Final = "on"
SNOW_OFF: Final = "off"
SNOW_MODES: Final = [SNOW_AUTOMATIC, SNOW_ON, SNOW_OFF]

# Switches for the parts of the effects; all on by default. "effects" is the master switch.
TOGGLE_HOLIDAYS: Final = "holidays"
TOGGLE_RAIN: Final = "rain"
TOGGLE_LEAVES: Final = "leaves"
TOGGLE_WASTE: Final = "waste"
TOGGLE_WASTE_TOMORROW: Final = "waste_tomorrow"
TOGGLE_PACKAGE: Final = "package"
TOGGLE_MAIL: Final = "mail"
TOGGLE_VACUUM: Final = "vacuum"
TOGGLE_ICE_CREAM: Final = "ice_cream"
TOGGLE_BEDTIME: Final = "bedtime"
TOGGLES: Final = [
    TOGGLE_HOLIDAYS,
    TOGGLE_RAIN,
    TOGGLE_LEAVES,
    TOGGLE_WASTE,
    TOGGLE_WASTE_TOMORROW,
    TOGGLE_PACKAGE,
    TOGGLE_MAIL,
    TOGGLE_VACUUM,
    TOGGLE_ICE_CREAM,
    TOGGLE_BEDTIME,
]

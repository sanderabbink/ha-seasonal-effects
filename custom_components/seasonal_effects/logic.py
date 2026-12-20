"""Pure calculations: which theme, which season, snow and weather effects.

Nothing in here touches Home Assistant, so it can be tested on its own.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date, datetime, timedelta

from .const import (
    COUNTRY_NL,
    COUNTRY_THEMES,
    RAIN_CONDITIONS,
    SNOWY_CONDITIONS,
    THEME_BIRTHDAY,
    THEME_CARNIVAL,
    THEME_CHRISTMAS,
    THEME_EASTER,
    THEME_FATHERS_DAY,
    THEME_HALLOWEEN,
    THEME_KINGS_DAY,
    THEME_LIBERATION_DAY,
    THEME_MOTHERS_DAY,
    THEME_NEW_YEAR,
    THEME_NONE,
    THEME_SINTERKLAAS,
    THEME_ST_MARTIN,
    THEME_VALENTINE,
    THUNDER_CONDITIONS,
    WEATHER_LEAVES,
    WEATHER_NONE,
    WEATHER_RAIN,
    WEATHER_THUNDER,
)


def easter_sunday(year: int) -> date:
    """Gregorian Easter Sunday (anonymous Gregorian algorithm)."""
    a = year % 19
    b, c = divmod(year, 100)
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l = (32 + 2 * e + 2 * i - h - k) % 7  # noqa: E741
    m = (a + 11 * h + 22 * l) // 451
    month, day = divmod(h + l - 7 * m + 114, 31)
    return date(year, month, day + 1)


def nth_weekday(year: int, month: int, weekday: int, n: int) -> date:
    """The n-th given weekday (Monday = 0) of a month."""
    first = date(year, month, 1)
    offset = (weekday - first.weekday()) % 7
    return first + timedelta(days=offset + 7 * (n - 1))


def kings_day(year: int) -> date:
    """Koningsdag: 27 April, or 26 April when the 27th is a Sunday."""
    day = date(year, 4, 27)
    return day - timedelta(days=1) if day.weekday() == 6 else day


def season(today: date, southern: bool = False) -> str:
    """Astronomical season (approximate dates), mirrored for the southern hemisphere."""
    md = today.month * 100 + today.day
    if 321 <= md < 621:
        name = "spring"
    elif 621 <= md < 923:
        name = "summer"
    elif 923 <= md < 1221:
        name = "autumn"
    else:
        name = "winter"
    if southern:
        name = {"spring": "autumn", "summer": "winter", "autumn": "spring", "winter": "summer"}[name]
    return name


def theme_for(
    now: datetime,
    country: str,
    enabled: Iterable[str] | None = None,
    birthday: bool = False,
) -> str:
    """Pick the theme for this moment. The first one that applies wins."""
    allowed = set(COUNTRY_THEMES.get(country, COUNTRY_THEMES[COUNTRY_NL]))
    if enabled is not None:
        allowed &= set(enabled)
    nl = country == COUNTRY_NL
    today = now.date()
    md = now.month * 100 + now.day
    year = now.year
    easter_delta = (today - easter_sunday(year)).days

    candidates: list[tuple[str, bool]] = [
        (THEME_NEW_YEAR, (md == 1231 and now.hour >= 18) or (md == 101 and now.hour < 1)),
        (THEME_BIRTHDAY, birthday),
        (THEME_SINTERKLAAS, 1115 <= md <= 1205),
        # In the Netherlands Christmas starts once Sinterklaas has gone.
        (THEME_CHRISTMAS, (1206 if nl else 1201) <= md <= 1226),
        (THEME_KINGS_DAY, today == kings_day(year)),
        (THEME_EASTER, easter_delta in (0, 1)),
        (THEME_CARNIVAL, easter_delta in (-49, -48, -47)),
        (THEME_VALENTINE, md == 214),
        (THEME_LIBERATION_DAY, md == 505),
        (THEME_MOTHERS_DAY, today == nth_weekday(year, 5, 6, 2)),
        (THEME_FATHERS_DAY, today == nth_weekday(year, 6, 6, 3)),
        (THEME_HALLOWEEN, md == 1031),
        (THEME_ST_MARTIN, md == 1111 and 16 <= now.hour < 21),
    ]
    for theme, applies in candidates:
        if applies and theme in allowed:
            return theme
    return THEME_NONE


def snow_for(
    previous: bool,
    current_season: str,
    condition: str | None,
    temperature: float | None,
    on_below: float,
    off_above: float,
) -> bool:
    """Snow in autumn and winter when it snows or is cold; between the two limits it keeps its state."""
    if current_season not in ("autumn", "winter"):
        return False
    snowy = condition in SNOWY_CONDITIONS
    if snowy or (temperature is not None and temperature < on_below):
        return True
    if temperature is not None and temperature > off_above:
        return False
    return previous


def weather_for(
    condition: str | None,
    current_season: str,
    wind_speed: float | None,
    wind_gust: float | None,
    leaves_wind: float,
    rain: bool = True,
    leaves: bool = True,
) -> str:
    """Rain or thunder from the weather condition; falling leaves in a windy autumn."""
    if rain and condition in THUNDER_CONDITIONS:
        return WEATHER_THUNDER
    if rain and condition in RAIN_CONDITIONS:
        return WEATHER_RAIN
    if leaves and current_season == "autumn":
        # Gusts count for 70 %, so one gust does not start a storm of leaves.
        wind = max(wind_speed or 0.0, (wind_gust or 0.0) * 0.7)
        if wind >= leaves_wind:
            return WEATHER_LEAVES
    return WEATHER_NONE


# The hour at which a theme is surely on: most themes all day, New Year's Eve from 18:00,
# St. Martin's Day from 16:00.
_PROBE_HOUR = {THEME_NEW_YEAR: 18, THEME_ST_MARTIN: 16}


def holiday_date(theme: str, year: int) -> date | None:
    """The day of the holiday itself in a year (for carnival: the Sunday it starts)."""
    easter = easter_sunday(year)
    return {
        THEME_NEW_YEAR: date(year, 12, 31),
        THEME_SINTERKLAAS: date(year, 12, 5),
        THEME_CHRISTMAS: date(year, 12, 25),
        THEME_KINGS_DAY: kings_day(year),
        THEME_EASTER: easter,
        THEME_CARNIVAL: easter - timedelta(days=49),
        THEME_VALENTINE: date(year, 2, 14),
        THEME_LIBERATION_DAY: date(year, 5, 5),
        THEME_MOTHERS_DAY: nth_weekday(year, 5, 6, 2),
        THEME_FATHERS_DAY: nth_weekday(year, 6, 6, 3),
        THEME_HALLOWEEN: date(year, 10, 31),
        THEME_ST_MARTIN: date(year, 11, 11),
    }.get(theme)


def next_theme(
    now: datetime, country: str, enabled: Iterable[str] | None = None
) -> tuple[str, datetime, date] | None:
    """The next holiday (today counts until it is over): its theme, when the theme starts, the day.

    Birthdays are left out. The start is found with theme_for, so the rules stay in one place.
    """
    allowed = set(COUNTRY_THEMES.get(country, COUNTRY_THEMES[COUNTRY_NL]))
    if enabled is not None:
        allowed &= set(enabled)
    allowed.discard(THEME_BIRTHDAY)
    today = now.date()
    found: list[tuple[date, int, str]] = []
    for order, theme in enumerate(t for t in COUNTRY_THEMES[COUNTRY_NL] if t in allowed):
        for year in (now.year, now.year + 1):
            day = holiday_date(theme, year)
            if day is not None and day >= today:
                found.append((day, order, theme))
                break
    if not found:
        return None
    day, _, theme = min(found)
    hour = _PROBE_HOUR.get(theme, 12)

    def at(d: date) -> datetime:
        return now.replace(year=d.year, month=d.month, day=d.day, hour=hour, minute=0,
                           second=0, microsecond=0)

    first = day
    for _ in range(60):
        before = first - timedelta(days=1)
        if theme_for(at(before), country, enabled) != theme:
            break
        first = before
    start = at(first).replace(hour=hour if theme in _PROBE_HOUR else 0)
    return theme, start, day

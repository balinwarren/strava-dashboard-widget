// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-orange; icon-glyph: running;

/**
 * Strava Triathlon Training Dashboard (Extra Large 4x6 iOS Widget)
 *
 * Keychain Setup:
 * Save a JSON string under the Keychain key "strava" with:
 * {
 *   "client_id": "YOUR_STRAVA_CLIENT_ID",
 *   "client_secret": "YOUR_STRAVA_CLIENT_SECRET",
 *   "access_token": "YOUR_ACCESS_TOKEN",
 *   "refresh_token": "YOUR_REFRESH_TOKEN",
 *   "expires_at": 1700000000
 * }
 */

// ============================================================================
// TOP-LEVEL CONFIGURATION (Colors & Race Target)
// ============================================================================

const BACKGROUND_COLOR = "#000000"; // Widget canvas background
const CARD_COLOR = "#121216";       // Card surface fill
const SWIM_COLOR = "#22D3EE";       // Cyan — Swim discipline accent
const BIKE_COLOR = "#B8FF2E";       // Lime green — Bike discipline accent
const RUN_COLOR = "#FB7185";        // Coral pink — Run discipline accent
const HEATMAP_COLOR = "#AF3FDE";    // Purple — Monthly activity heatmap
const COUNTDOWN_COLOR = "#FACC15";  // Gold/amber — Race countdown highlight
const STREAK_COLOR = "#FB923C";     // Orange/amber — Streak icon & accent
const TEXT_PRIMARY = "#FFFFFF";     // Primary text
const TEXT_MUTED = "#8E8E93";       // Secondary/muted labels

const RACE_NAME = "IM 70.3 VICTORIA";
const RACE_DATE = "2027-05-30";     // YYYY-MM-DD (weeks when >= 7 days, days when < 7 days)

// ============================================================================
// CONSTANTS & STRAVA KEYCHAIN AUTH
// ============================================================================

const KEYCHAIN_KEY = "strava";
const STRAVA_TOKEN_URL = "https://www.strava.com/oauth/token";
const STRAVA_ACTIVITIES_URL = "https://www.strava.com/api/v3/athlete/activities";

const METERS_TO_YARDS = 1.0936133;
const METERS_TO_MILES = 1 / 1609.344;
const MONTHS_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

async function getValidAccessToken() {
    if (!Keychain.contains(KEYCHAIN_KEY)) {
        throw new Error(`Missing Keychain entry "${KEYCHAIN_KEY}".`);
    }

    let tokenData;
    try {
        tokenData = JSON.parse(Keychain.get(KEYCHAIN_KEY));
    } catch (err) {
        throw new Error(`Invalid JSON in Keychain "${KEYCHAIN_KEY}".`);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (tokenData.access_token && tokenData.expires_at && nowSec < tokenData.expires_at - 300) {
        return tokenData.access_token;
    }

    if (!tokenData.client_id || !tokenData.client_secret || !tokenData.refresh_token) {
        throw new Error("Keychain token missing client_id, client_secret, or refresh_token.");
    }

    const req = new Request(STRAVA_TOKEN_URL);
    req.method = "POST";
    req.headers = { "Content-Type": "application/x-www-form-urlencoded" };
    req.body = [
        `client_id=${encodeURIComponent(tokenData.client_id)}`,
        `client_secret=${encodeURIComponent(tokenData.client_secret)}`,
        `grant_type=refresh_token`,
        `refresh_token=${encodeURIComponent(tokenData.refresh_token)}`
    ].join("&");

    const refreshed = await req.loadJSON();
    if (!refreshed || !refreshed.access_token) {
        throw new Error("Strava token refresh failed.");
    }

    const updated = {
        client_id: tokenData.client_id,
        client_secret: tokenData.client_secret,
        access_token: refreshed.access_token,
        refresh_token: refreshed.refresh_token || tokenData.refresh_token,
        expires_at: refreshed.expires_at
    };

    Keychain.set(KEYCHAIN_KEY, JSON.stringify(updated));
    return updated.access_token;
}

// ============================================================================
// STRAVA DATA FETCHING
// ============================================================================

async function fetchActivities(accessToken, afterEpochSec) {
    const allActivities = [];
    const perPage = 200;
    const maxPages = 5;

    for (let page = 1; page <= maxPages; page++) {
        const url = `${STRAVA_ACTIVITIES_URL}?after=${afterEpochSec}&per_page=${perPage}&page=${page}`;
        const req = new Request(url);
        req.headers = { Authorization: `Bearer ${accessToken}` };

        const batch = await req.loadJSON();
        if (!Array.isArray(batch)) {
            throw new Error(batch && batch.message ? batch.message : "Failed to load Strava activities.");
        }

        allActivities.push(...batch);
        if (batch.length < perPage) break;
    }

    return allActivities;
}

// ============================================================================
// DATE & FORMATTING HELPERS
// ============================================================================

function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function parseLocalDateKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
}

function getActivityDateKey(activity) {
    // Strava start_date_local is formatted as YYYY-MM-DDTHH:MM:SSZ in the athlete's local time.
    // Slicing the first 10 characters avoids UTC offset shifts.
    if (activity.start_date_local) {
        return activity.start_date_local.slice(0, 10);
    }
    return toDateKey(new Date(activity.start_date));
}

function getWeekBounds(now) {
    const localMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = localMidnight.getDay(); // 0 = Sun, 1 = Mon, ...
    const diffToMonday = day === 0 ? -6 : 1 - day;

    const monday = new Date(localMidnight);
    monday.setDate(localMidnight.getDate() + diffToMonday);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    return { monday, sunday };
}

function formatDateRange(start, end) {
    const sMonth = MONTHS_SHORT[start.getMonth()];
    const eMonth = MONTHS_SHORT[end.getMonth()];
    const sDay = start.getDate();
    const eDay = end.getDate();

    if (start.getFullYear() !== end.getFullYear()) {
        return `${sMonth} ${sDay}, ${start.getFullYear()} – ${eMonth} ${eDay}, ${end.getFullYear()}`;
    }
    return `${sMonth} ${sDay} – ${eMonth} ${eDay}, ${end.getFullYear()}`;
}

function formatRaceDate(raceDateStr) {
    const d = parseLocalDateKey(raceDateStr);
    return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function computeRaceCountdown(now, raceDateStr) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = parseLocalDateKey(raceDateStr);
    const diffDays = Math.max(0, Math.round((target - today) / 86400000));

    if (diffDays === 0) return "RACE DAY";
    if (diffDays < 7) return `${diffDays} ${diffDays === 1 ? "DAY" : "DAYS"}`;
    const weeks = Math.round(diffDays / 7);
    return `${weeks} ${weeks === 1 ? "WEEK" : "WEEKS"}`;
}

function formatDuration(totalSeconds) {
    const mins = Math.round((totalSeconds || 0) / 60);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    return `${h}h ${m}m`;
}

function formatNumber(n) {
    return Math.round(n).toLocaleString("en-US");
}

function formatPace(secondsPerUnit) {
    if (!secondsPerUnit || !isFinite(secondsPerUnit) || secondsPerUnit <= 0) return "";
    const totalSec = Math.round(secondsPerUnit);
    const m = Math.floor(totalSec / 60);
    const s = String(totalSec % 60).padStart(2, "0");
    return `${m}:${s}`;
}

function classifyDiscipline(activity) {
    const kind = (activity.sport_type || activity.type || "").toLowerCase();
    if (kind.includes("swim")) return "swim";
    if (kind.includes("ride") || kind.includes("bike") || kind.includes("cycling")) return "bike";
    if (kind.includes("run")) return "run";
    return "other";
}

function getWorkoutIconConfig(activity) {
    if (!activity) {
        return { symbols: ["figure.mixed.cardio", "bolt.fill"], color: TEXT_MUTED };
    }

    const kind = (activity.sport_type || activity.type || "").toLowerCase();

    // Swim
    if (kind === "openwaterswim") {
        return { symbols: ["figure.open.water.swim", "figure.pool.swim"], color: SWIM_COLOR };
    }
    if (kind.includes("swim")) {
        return { symbols: ["figure.pool.swim", "drop.fill"], color: SWIM_COLOR };
    }

    // Bike
    if (kind === "virtualride") {
        return { symbols: ["figure.indoor.cycle", "figure.outdoor.cycle", "bicycle"], color: BIKE_COLOR };
    }
    if (kind.includes("ride") || kind.includes("bike") || kind.includes("cycling")) {
        return { symbols: ["figure.outdoor.cycle", "bicycle"], color: BIKE_COLOR };
    }

    // Run
    if (kind.includes("run")) {
        return { symbols: ["figure.run"], color: RUN_COLOR };
    }

    // Walk & Hike
    if (kind === "hike") {
        return { symbols: ["figure.hiking", "figure.walk"], color: STREAK_COLOR };
    }
    if (kind === "walk") {
        return { symbols: ["figure.walk"], color: STREAK_COLOR };
    }

    // Golf
    if (kind === "golf") {
        return { symbols: ["figure.golf"], color: STREAK_COLOR };
    }

    // Strength & Crossfit
    if (kind === "weighttraining" || kind === "crossfit" || kind === "workout") {
        return { symbols: ["figure.strengthtraining.traditional", "dumbbell.fill"], color: STREAK_COLOR };
    }

    // Yoga & Pilates
    if (kind === "yoga") {
        return { symbols: ["figure.yoga", "figure.mind.and.body"], color: STREAK_COLOR };
    }
    if (kind === "pilates") {
        return { symbols: ["figure.pilates", "figure.core.training", "figure.yoga"], color: STREAK_COLOR };
    }

    // Rowing
    if (kind.includes("row")) {
        return { symbols: ["figure.rower", "oar.2.crossed"], color: STREAK_COLOR };
    }

    // Racquet Sports
    if (kind === "tennis") {
        return { symbols: ["figure.tennis", "tennis.racket"], color: STREAK_COLOR };
    }
    if (kind === "pickleball") {
        return { symbols: ["figure.pickleball", "figure.tennis", "figure.racquetball"], color: STREAK_COLOR };
    }
    if (kind === "badminton") {
        return { symbols: ["figure.badminton", "figure.tennis"], color: STREAK_COLOR };
    }
    if (kind === "squash") {
        return { symbols: ["figure.squash", "figure.racquetball"], color: STREAK_COLOR };
    }
    if (kind === "racquetball") {
        return { symbols: ["figure.racquetball", "figure.tennis"], color: STREAK_COLOR };
    }

    // Team Court / Field Sports
    if (kind === "soccer") {
        return { symbols: ["figure.soccer", "soccerball"], color: STREAK_COLOR };
    }
    if (kind === "basketball") {
        return { symbols: ["figure.basketball", "basketball.fill"], color: STREAK_COLOR };
    }

    // Winter Sports
    if (kind === "snowboard") {
        return { symbols: ["figure.snowboarding", "snowflake"], color: STREAK_COLOR };
    }
    if (kind === "nordicski" || kind === "backcountryski") {
        return { symbols: ["figure.skiing.crosscountry", "figure.skiing.downhill"], color: STREAK_COLOR };
    }
    if (kind.includes("ski")) {
        return { symbols: ["figure.skiing.downhill", "snowflake"], color: STREAK_COLOR };
    }

    // Climbing
    if (kind.includes("climb")) {
        return { symbols: ["figure.climbing"], color: STREAK_COLOR };
    }

    // Cardio Machines
    if (kind === "elliptical") {
        return { symbols: ["figure.elliptical", "figure.mixed.cardio"], color: STREAK_COLOR };
    }
    if (kind === "stairstepper") {
        return { symbols: ["figure.stair.stepper", "figure.stairs"], color: STREAK_COLOR };
    }

    // Water Sports
    if (kind === "surfing") {
        return { symbols: ["figure.surfing", "water.waves"], color: STREAK_COLOR };
    }
    if (kind === "kayaking" || kind === "canoeing" || kind === "standuppaddling") {
        return { symbols: ["oar.2.crossed", "figure.surfing", "water.waves"], color: STREAK_COLOR };
    }

    // Default fallback
    return { symbols: ["figure.mixed.cardio", "bolt.fill"], color: TEXT_PRIMARY };
}

// ============================================================================
// METRICS COMPUTATION
// ============================================================================

function computeDashboardMetrics(activities, now) {
    const { monday, sunday } = getWeekBounds(now);
    const monKey = toDateKey(monday);
    const sunKey = toDateKey(sunday);

    const year = now.getFullYear();
    const month = now.getMonth();
    const todayDay = now.getDate();
    const totalMonthDays = new Date(year, month + 1, 0).getDate();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month, totalMonthDays);
    const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}-`;

    const weekly = {
        swim: { meters: 0, count: 0, seconds: 0 },
        bike: { meters: 0, count: 0, seconds: 0 },
        run: { meters: 0, count: 0, seconds: 0 },
        totalSeconds: 0
    };

    const activeDateKeys = new Set();
    const monthDayCounts = new Array(totalMonthDays + 1).fill(0);

    for (const act of activities) {
        const dateKey = getActivityDateKey(act);
        activeDateKeys.add(dateKey);

        if (dateKey >= monKey && dateKey <= sunKey) {
            const disc = classifyDiscipline(act);
            const dist = act.distance || 0;
            const secs = act.moving_time || 0;
            weekly.totalSeconds += secs;

            if (disc !== "other") {
                weekly[disc].meters += dist;
                weekly[disc].count += 1;
                weekly[disc].seconds += secs;
            }
        }

        if (dateKey.startsWith(monthPrefix)) {
            const dayNum = Number(dateKey.slice(8, 10));
            if (dayNum >= 1 && dayNum <= totalMonthDays) {
                monthDayCounts[dayNum] += 1;
            }
        }
    }

    // Current consecutive day streak (includes today, or yesterday if today not yet logged)
    const todayMidnight = new Date(year, month, todayDay);
    const todayKey = toDateKey(todayMidnight);
    const yesterday = new Date(todayMidnight);
    yesterday.setDate(todayDay - 1);
    const yesterdayKey = toDateKey(yesterday);

    let streak = 0;
    let cursor = null;
    if (activeDateKeys.has(todayKey)) {
        cursor = new Date(todayMidnight);
    } else if (activeDateKeys.has(yesterdayKey)) {
        cursor = new Date(yesterday);
    }

    while (cursor && activeDateKeys.has(toDateKey(cursor))) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
    }

    // Monthly trained days count
    let trainedDays = 0;
    for (let d = 1; d <= totalMonthDays; d++) {
        if (monthDayCounts[d] > 0) trainedDays += 1;
    }

    // Latest workout (activities sorted newest first)
    const sorted = [...activities].sort((a, b) =>
        (b.start_date_local || b.start_date || "").localeCompare(a.start_date_local || a.start_date || "")
    );
    const latest = sorted[0] || null;

    return {
        weekRangeLabel: formatDateRange(monday, sunday),
        monthRangeLabel: formatDateRange(monthStart, monthEnd),
        weekly,
        streak,
        monthDayCounts,
        totalMonthDays,
        todayDay,
        trainedDays,
        latest
    };
}

// ============================================================================
// DRAWING HELPERS (8x4 Monthly Heatmap via DrawContext)
// ============================================================================

function drawDashedRoundedRect(ctx, x, y, w, h, r, strokeColor, lineWidth) {
    ctx.setStrokeColor(strokeColor);
    ctx.setLineWidth(lineWidth);

    const dash = 3.5;
    const gap = 3;

    function drawDashedSegment(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len <= 0) return;
        const ux = dx / len;
        const uy = dy / len;

        let pos = 0;
        while (pos < len) {
            const segEnd = Math.min(pos + dash, len);
            const p = new Path();
            p.move(new Point(x1 + ux * pos, y1 + uy * pos));
            p.addLine(new Point(x1 + ux * segEnd, y1 + uy * segEnd));
            ctx.addPath(p);
            ctx.strokePath();
            pos += dash + gap;
        }
    }

    drawDashedSegment(x + r, y, x + w - r, y);         // Top
    drawDashedSegment(x + w, y + r, x + w, y + h - r); // Right
    drawDashedSegment(x + w - r, y + h, x + r, y + h); // Bottom
    drawDashedSegment(x, y + h - r, x, y + r);         // Left
}

function drawHeatmapGrid(dayCounts, totalDays, todayDay) {
    const cols = 8;
    const rows = 4;
    const cellSize = 24;
    const gap = 7;
    const cornerRadius = 5;

    const width = cols * cellSize + (cols - 1) * gap;
    const height = rows * cellSize + (rows - 1) * gap;

    const ctx = new DrawContext();
    ctx.size = new Size(width, height);
    ctx.opaque = false;
    ctx.respectScreenScale = true;

    for (let i = 0; i < cols * rows; i++) {
        const dayNum = i + 1;
        if (dayNum > totalDays) break;

        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = col * (cellSize + gap);
        const y = row * (cellSize + gap);
        const rect = new Rect(x, y, cellSize, cellSize);

        if (dayNum > todayDay) {
            // Future day: subtle dimmed cell
            ctx.setFillColor(new Color(HEATMAP_COLOR, 0.08));
            const p = new Path();
            p.addRoundedRect(rect, cornerRadius, cornerRadius);
            ctx.addPath(p);
            ctx.fillPath();
        } else {
            const count = dayCounts[dayNum] || 0;
            if (count === 0) {
                // Rest day: dashed outline
                drawDashedRoundedRect(ctx, x + 0.75, y + 0.75, cellSize - 1.5, cellSize - 1.5, cornerRadius, new Color(TEXT_MUTED, 0.45), 1.3);
            } else {
                const alpha = count >= 3 ? 1.0 : count === 2 ? 0.72 : 0.42;
                ctx.setFillColor(new Color(HEATMAP_COLOR, alpha));
                const p = new Path();
                p.addRoundedRect(rect, cornerRadius, cornerRadius);
                ctx.addPath(p);
                ctx.fillPath();
            }
        }
    }

    return ctx.getImage();
}

function drawLegendSwatch(type) {
    const size = 10;
    const ctx = new DrawContext();
    ctx.size = new Size(size, size);
    ctx.opaque = false;
    ctx.respectScreenScale = true;

    if (type === "rest") {
        drawDashedRoundedRect(ctx, 0.75, 0.75, size - 1.5, size - 1.5, 2.5, new Color(TEXT_MUTED, 0.6), 1.1);
    } else {
        const alpha = type === 3 ? 1.0 : type === 2 ? 0.72 : 0.42;
        ctx.setFillColor(new Color(HEATMAP_COLOR, alpha));
        const p = new Path();
        p.addRoundedRect(new Rect(0, 0, size, size), 2.5, 2.5);
        ctx.addPath(p);
        ctx.fillPath();
    }

    return ctx.getImage();
}

// ============================================================================
// WIDGET UI BUILDERS
// ============================================================================

function getSafeSFSymbol(candidates, size) {
    const list = Array.isArray(candidates) ? candidates : [candidates];
    const fullList = [...list, "figure.mixed.cardio", "bolt.fill"];

    for (const name of fullList) {
        if (!name) continue;
        const sym = SFSymbol.named(name);
        if (sym) {
            sym.applyFont(Font.systemFont(size));
            return sym;
        }
    }
    return null;
}

function addSFSymbol(stack, symbolNames, size, hexColor) {
    const sym = getSafeSFSymbol(symbolNames, size);
    if (!sym) return null;
    const img = stack.addImage(sym.image);
    img.imageSize = new Size(size, size);
    img.tintColor = new Color(hexColor);
    return img;
}

function buildDisciplineCard(parent, { label, symbol, colorHex, valueText, count, seconds }) {
    const card = parent.addStack();
    card.backgroundColor = new Color(CARD_COLOR);
    card.cornerRadius = 12;
    card.layoutHorizontally();
    card.centerAlignContent();
    card.setPadding(9, 10, 9, 12);

    // Left vertical accent bar
    const bar = card.addStack();
    bar.backgroundColor = new Color(colorHex);
    bar.cornerRadius = 2;
    bar.size = new Size(4, 28);

    card.addSpacer(10);

    // Icon + Discipline Label
    const left = card.addStack();
    left.layoutHorizontally();
    left.centerAlignContent();
    addSFSymbol(left, symbol, 14, colorHex);
    left.addSpacer(6);

    const lbl = left.addText(label);
    lbl.font = Font.boldSystemFont(12);
    lbl.textColor = new Color(colorHex);

    card.addSpacer();

    // Right metrics: bold distance + sessions/time
    const right = card.addStack();
    right.layoutVertically();

    const valRow = right.addStack();
    valRow.layoutHorizontally();
    valRow.addSpacer();
    const valTxt = valRow.addText(valueText);
    valTxt.font = Font.boldSystemFont(16);
    valTxt.textColor = new Color(TEXT_PRIMARY);

    const subRow = right.addStack();
    subRow.layoutHorizontally();
    subRow.addSpacer();
    const sessionWord = count === 1 ? "session" : "sessions";
    const subTxt = subRow.addText(`${count} ${sessionWord} · ${formatDuration(seconds)}`);
    subTxt.font = Font.mediumSystemFont(10);
    subTxt.textColor = new Color(TEXT_MUTED);
}

function formatLatestWorkoutSummary(act) {
    if (!act) return "No recent workouts logged";

    const disc = classifyDiscipline(act);
    const distMeters = act.distance || 0;
    const secs = act.moving_time || 0;
    const parts = [];

    if (disc === "swim" && distMeters > 0) {
        const yards = distMeters * METERS_TO_YARDS;
        parts.push(`${formatNumber(yards)} yd`);
        if (secs > 0) {
            const pacePer100Yd = secs / (yards / 100);
            parts.push(`${formatPace(pacePer100Yd)}/100yd`);
        }
    } else if (disc === "bike" && distMeters > 0) {
        const miles = distMeters * METERS_TO_MILES;
        parts.push(`${miles.toFixed(1)} mi`);
        if (secs > 0) {
            const mph = miles / (secs / 3600);
            parts.push(`${mph.toFixed(1)} mph`);
        }
    } else if (disc === "run" && distMeters > 0) {
        const miles = distMeters * METERS_TO_MILES;
        parts.push(`${miles.toFixed(1)} mi`);
        if (secs > 0) {
            const pacePerMi = secs / miles;
            parts.push(`${formatPace(pacePerMi)}/mi`);
        }
    } else {
        if (distMeters > 0) parts.push(`${(distMeters * METERS_TO_MILES).toFixed(1)} mi`);
        if (secs > 0) parts.push(formatDuration(secs));
    }

    if (act.has_heartrate && act.average_heartrate) {
        parts.push(`${Math.round(act.average_heartrate)} bpm`);
    }

    return parts.join(" · ");
}

function buildWidget(metrics, now) {
    const widget = new ListWidget();
    widget.backgroundColor = new Color(BACKGROUND_COLOR);
    widget.setPadding(14, 16, 14, 16);

    // ── 1. Top Header (Week Range) ───────────────────────────────────────────
    const headerRow = widget.addStack();
    headerRow.layoutHorizontally();
    headerRow.centerAlignContent();
    const weekHdr = headerRow.addText(metrics.weekRangeLabel);
    weekHdr.font = Font.semiboldSystemFont(11);
    weekHdr.textColor = new Color(TEXT_MUTED);
    headerRow.addSpacer();

    widget.addSpacer(8);

    // ── 2. Top Side-by-Side Cards (Race Countdown + Weekly Summary) ──────────
    const topRow = widget.addStack();
    topRow.layoutHorizontally();

    // Left: Race Countdown Card (flexible horizontal row ensures equal 50/50 stretch)
    const raceCard = topRow.addStack();
    raceCard.backgroundColor = new Color(CARD_COLOR);
    raceCard.cornerRadius = 14;
    raceCard.layoutVertically();
    raceCard.setPadding(10, 12, 10, 12);

    const raceTitleRow = raceCard.addStack();
    raceTitleRow.layoutHorizontally();
    const raceTitle = raceTitleRow.addText(RACE_NAME);
    raceTitle.font = Font.boldSystemFont(10);
    raceTitle.textColor = new Color(TEXT_PRIMARY);
    raceTitle.lineLimit = 1;
    raceTitleRow.addSpacer();

    const raceDateTxt = raceCard.addText(formatRaceDate(RACE_DATE));
    raceDateTxt.font = Font.mediumSystemFont(9);
    raceDateTxt.textColor = new Color(TEXT_MUTED);

    raceCard.addSpacer(4);

    const countdownTxt = raceCard.addText(computeRaceCountdown(now, RACE_DATE));
    countdownTxt.font = Font.heavySystemFont(20);
    countdownTxt.textColor = new Color(COUNTDOWN_COLOR);
    countdownTxt.lineLimit = 1;

    topRow.addSpacer(8);

    // Right: Weekly Summary & Streak Card (flexible horizontal rows stretch flush to right edge)
    const summaryCard = topRow.addStack();
    summaryCard.backgroundColor = new Color(CARD_COLOR);
    summaryCard.cornerRadius = 14;
    summaryCard.layoutVertically();
    summaryCard.setPadding(10, 12, 10, 12);

    const summaryTopRow = summaryCard.addStack();
    summaryTopRow.layoutHorizontally();
    const totalTimeTxt = summaryTopRow.addText(formatDuration(metrics.weekly.totalSeconds));
    totalTimeTxt.font = Font.heavySystemFont(20);
    totalTimeTxt.textColor = new Color(TEXT_PRIMARY);
    summaryTopRow.addSpacer();

    const thisWeekLbl = summaryCard.addText("THIS WEEK");
    thisWeekLbl.font = Font.semiboldSystemFont(9);
    thisWeekLbl.textColor = new Color(TEXT_MUTED);

    summaryCard.addSpacer(5);

    const streakRow = summaryCard.addStack();
    streakRow.layoutHorizontally();
    streakRow.centerAlignContent();
    addSFSymbol(streakRow, "flame.fill", 11, STREAK_COLOR);
    streakRow.addSpacer(4);
    const streakTxt = streakRow.addText(`${metrics.streak} DAY STREAK`);
    streakTxt.font = Font.boldSystemFont(10);
    streakTxt.textColor = new Color(STREAK_COLOR);
    streakTxt.lineLimit = 1;
    streakRow.addSpacer();

    widget.addSpacer(8);

    // ── 3. Three Stacked Discipline Cards ────────────────────────────────────
    buildDisciplineCard(widget, {
        label: "SWIM",
        symbol: "figure.pool.swim",
        colorHex: SWIM_COLOR,
        valueText: `${formatNumber(metrics.weekly.swim.meters * METERS_TO_YARDS)} yd`,
        count: metrics.weekly.swim.count,
        seconds: metrics.weekly.swim.seconds
    });

    widget.addSpacer(6);

    buildDisciplineCard(widget, {
        label: "BIKE",
        symbol: "bicycle",
        colorHex: BIKE_COLOR,
        valueText: `${(metrics.weekly.bike.meters * METERS_TO_MILES).toFixed(1)} mi`,
        count: metrics.weekly.bike.count,
        seconds: metrics.weekly.bike.seconds
    });

    widget.addSpacer(6);

    buildDisciplineCard(widget, {
        label: "RUN",
        symbol: "figure.run",
        colorHex: RUN_COLOR,
        valueText: `${(metrics.weekly.run.meters * METERS_TO_MILES).toFixed(1)} mi`,
        count: metrics.weekly.run.count,
        seconds: metrics.weekly.run.seconds
    });

    widget.addSpacer(8);

    // ── 4. Monthly Heatmap Card (Orange) ─────────────────────────────────────
    const heatCard = widget.addStack();
    heatCard.backgroundColor = new Color(CARD_COLOR);
    heatCard.cornerRadius = 14;
    heatCard.layoutVertically();
    heatCard.setPadding(10, 12, 10, 12);

    const heatHeader = heatCard.addStack();
    heatHeader.layoutHorizontally();
    heatHeader.centerAlignContent();

    const monthRangeTxt = heatHeader.addText(metrics.monthRangeLabel);
    monthRangeTxt.font = Font.semiboldSystemFont(10);
    monthRangeTxt.textColor = new Color(TEXT_MUTED);

    heatHeader.addSpacer();

    const trainedCountTxt = heatHeader.addText(`${metrics.trainedDays}`);
    trainedCountTxt.font = Font.boldSystemFont(11);
    trainedCountTxt.textColor = new Color(HEATMAP_COLOR);

    const trainedTotalTxt = heatHeader.addText(`/${metrics.totalMonthDays} days trained`);
    trainedTotalTxt.font = Font.mediumSystemFont(10);
    trainedTotalTxt.textColor = new Color(TEXT_MUTED);

    heatCard.addSpacer(7);

    const gridRow = heatCard.addStack();
    gridRow.layoutHorizontally();
    gridRow.addSpacer();
    const gridImg = gridRow.addImage(
        drawHeatmapGrid(metrics.monthDayCounts, metrics.totalMonthDays, metrics.todayDay)
    );
    gridImg.resizable = true;
    gridRow.addSpacer();

    heatCard.addSpacer(7);

    const legendRow = heatCard.addStack();
    legendRow.layoutHorizontally();
    legendRow.centerAlignContent();

    const sqLbl = legendRow.addText("1 square = 1 day");
    sqLbl.font = Font.mediumSystemFont(9);
    sqLbl.textColor = new Color(TEXT_MUTED);

    legendRow.addSpacer();

    const restLbl = legendRow.addText("Rest ");
    restLbl.font = Font.mediumSystemFont(9);
    restLbl.textColor = new Color(TEXT_MUTED);

    const restSwatch = legendRow.addImage(drawLegendSwatch("rest"));
    restSwatch.imageSize = new Size(9, 9);

    legendRow.addSpacer(5);

    for (const level of [1, 2, 3]) {
        const sw = legendRow.addImage(drawLegendSwatch(level));
        sw.imageSize = new Size(9, 9);
        legendRow.addSpacer(3);
    }

    const plusLbl = legendRow.addText("3+");
    plusLbl.font = Font.mediumSystemFont(9);
    plusLbl.textColor = new Color(TEXT_MUTED);

    widget.addSpacer(8);

    // ── 5. Bottom Strip (Latest Workout) ─────────────────────────────────────
    const latestCard = widget.addStack();
    latestCard.backgroundColor = new Color(CARD_COLOR);
    latestCard.cornerRadius = 12;
    latestCard.layoutHorizontally();
    latestCard.centerAlignContent();
    latestCard.setPadding(8, 12, 8, 12);

    const iconCfg = getWorkoutIconConfig(metrics.latest);
    addSFSymbol(latestCard, iconCfg.symbols, 18, iconCfg.color);
    latestCard.addSpacer(10);

    const latestLeft = latestCard.addStack();
    latestLeft.layoutVertically();

    const latestTag = latestLeft.addText("LATEST WORKOUT");
    latestTag.font = Font.boldSystemFont(9);
    latestTag.textColor = new Color(TEXT_MUTED);

    const latestName = latestLeft.addText(metrics.latest ? metrics.latest.name : "—");
    latestName.font = Font.semiboldSystemFont(12);
    latestName.textColor = new Color(TEXT_PRIMARY);
    latestName.lineLimit = 1;

    latestCard.addSpacer();
    latestCard.addSpacer(8);

    const latestRight = latestCard.addStack();
    latestRight.layoutVertically();
    const latestStats = latestRight.addText(formatLatestWorkoutSummary(metrics.latest));
    latestStats.font = Font.mediumSystemFont(11);
    latestStats.textColor = new Color(TEXT_MUTED);
    latestStats.lineLimit = 1;
    latestStats.rightAlignText();

    return widget;
}

function buildErrorWidget(message) {
    const widget = new ListWidget();
    widget.backgroundColor = new Color(BACKGROUND_COLOR);
    widget.setPadding(16, 16, 16, 16);

    const title = widget.addText("Strava Triathlon Dashboard");
    title.font = Font.boldSystemFont(14);
    title.textColor = new Color(HEATMAP_COLOR);

    widget.addSpacer(6);

    const err = widget.addText(message);
    err.font = Font.mediumSystemFont(12);
    err.textColor = new Color(TEXT_PRIMARY);

    return widget;
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

async function main() {
    let widget;
    try {
        const now = new Date();
        const { monday } = getWeekBounds(now);
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const streakLookback = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 90);

        const earliest = new Date(Math.min(monday.getTime(), monthStart.getTime(), streakLookback.getTime()));
        const afterEpochSec = Math.floor(earliest.getTime() / 1000);

        const accessToken = await getValidAccessToken();
        const activities = await fetchActivities(accessToken, afterEpochSec);
        const metrics = computeDashboardMetrics(activities, now);

        widget = buildWidget(metrics, now);
    } catch (err) {
        widget = buildErrorWidget(err && err.message ? err.message : String(err));
    }

    if (config.runsInWidget) {
        Script.setWidget(widget);
    } else if (Device.isPad()) {
        await widget.presentExtraLarge();
    } else {
        await widget.presentLarge();
    }
    Script.complete();
}

await main();
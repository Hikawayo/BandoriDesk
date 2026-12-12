#!/usr/bin/env python3
"""
BandoriDesk Playwright Inspection & Pixel Occlusion Gate.

Starts a local Vite dev server (unless --url is passed), injects
scripts/overnight/tauri-mock.js into window.__TAURI_INTERNALS__, captures the
full index.html + settings.html state matrix, checks console/page errors, and
runs canvas pixel-level bubble-vs-head occlusion & layout checks.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from playwright.sync_api import ConsoleMessage, Error as PlaywrightError, Page, sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

REPO_ROOT = Path(__file__).resolve().parents[2]
MOCK_SCRIPT_PATH = Path(__file__).resolve().parent / "tauri-mock.js"

BAND_SHORT_NAMES = ["PPP", "AG", "HHW", "P*P", "Roselia", "Monika", "RAS", "MyGO"]

CHAR_IDS = [f"gbp-{i:03d}" for i in range(1, 41)]


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def wait_for_http_ready(url: str, timeout_sec: float = 30.0) -> None:
    deadline = time.monotonic() + timeout_sec
    last_err: Exception | None = None
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status == 200:
                    return
        except Exception as exc:  # noqa: BLE001
            last_err = exc
        time.sleep(0.25)
    raise RuntimeError(f"Vite server did not become ready at {url}: {last_err}")


def start_vite_server(port: int) -> subprocess.Popen[bytes]:
    npx_bin = shutil.which("npx.cmd" if os.name == "nt" else "npx") or "npx"
    cmd = [npx_bin, "vite", "--host", "127.0.0.1", "--port", str(port), "--strictPort"]
    kwargs: dict[str, Any] = {
        "cwd": str(REPO_ROOT),
        "stdout": subprocess.PIPE,
        "stderr": subprocess.STDOUT,
    }
    if os.name == "nt":
        kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP  # type: ignore[attr-defined]
    else:
        kwargs["start_new_session"] = True
    return subprocess.Popen(cmd, **kwargs)


def stop_vite_server(proc: subprocess.Popen[bytes] | None) -> None:
    if proc is None or proc.poll() is not None:
        return
    try:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=False,
            )
        else:
            os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
    except Exception:  # noqa: BLE001
        proc.kill()


def launch_browser(p: Any):
    args = ["--autoplay-policy=no-user-gesture-required"]
    if os.name != "nt":
        args.extend(["--no-sandbox", "--disable-dev-shm-usage"])

    env_exe = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH")
    if env_exe and Path(env_exe).exists():
        return p.chromium.launch(headless=True, executable_path=env_exe, args=args)

    attempts: list[dict[str, Any]] = [{}]
    for candidate in (
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ):
        if Path(candidate).exists():
            attempts.append({"executable_path": candidate})
    if os.name == "nt":
        attempts.extend([{"channel": "msedge"}, {"channel": "chrome"}])

    errors: list[str] = []
    for opts in attempts:
        try:
            return p.chromium.launch(headless=True, args=args, **opts)
        except PlaywrightError as exc:
            errors.append(f"{opts}: {exc}")
    raise RuntimeError("Unable to launch Chromium/Chrome/Edge:\n" + "\n".join(errors))


def open_mocked_page(
    browser: Any,
    mock_source: str,
    url: str,
    width: int,
    height: int,
    mock_config: dict[str, Any],
):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=1,
    )
    config_js = f"window.__BANDORI_MOCK_CONFIG__ = {json.dumps(mock_config, ensure_ascii=False)};"
    context.add_init_script(config_js)
    context.add_init_script(mock_source)
    page = context.new_page()

    console_errors: list[str] = []
    page_errors: list[str] = []
    failed_requests: list[str] = []

    def on_console(msg: ConsoleMessage) -> None:
        if msg.type == "error":
            console_errors.append(msg.text)

    page.on("console", on_console)
    page.on("pageerror", lambda err: page_errors.append(str(err)))
    page.on(
        "response",
        lambda res: failed_requests.append(f"{res.status} {res.url}")
        if res.status >= 400 and res.url.startswith("http://127.0.0.1")
        else None,
    )
    page.on(
        "requestfailed",
        lambda req: failed_requests.append(f"FAILED {req.url}: {req.failure}")
        if req.url.startswith("http://127.0.0.1")
        else None,
    )

    page.goto(url, wait_until="networkidle")
    return context, page, console_errors, page_errors, failed_requests


def wait_for_pet_render(page: Page, timeout_ms: int = 8000) -> None:
    page.wait_for_function(
        """() => {
            const canvas = document.getElementById('pet-canvas');
            if (!canvas || canvas.width === 0 || canvas.height === 0) return false;
            const ctx = canvas.getContext('2d');
            if (!ctx) return false;
            const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let count = 0;
            for (let i = 3; i < data.length; i += 16) {
                if (data[i] > 20) {
                    count++;
                    if (count > 200) return true;
                }
            }
            return false;
        }""",
        timeout=timeout_ms,
    )
    page.evaluate(
        "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))"
    )


def evaluate_pet_metrics(
    page: Page,
    *,
    expect_bubble: bool,
    check_bubble_occlusion: bool,
    dual_mode: bool = False,
    expect_pomodoro: bool = False,
    expect_hud: bool = False,
) -> dict[str, Any]:
    return page.evaluate(
        """({ expectBubble, checkBubbleOcclusion, dualMode, expectPomodoro, expectHud }) => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const canvas = document.getElementById('pet-canvas');
            const bubble = document.getElementById('pet-bubble');
            const pomo = document.getElementById('pomodoro-badge');
            const hud = document.getElementById('pet-hud');

            const ctx = canvas.getContext('2d');
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = img.data;
            const cw = canvas.width;
            const ch = canvas.height;
            const dpr = cw / Math.max(1, canvas.clientWidth || vw);

            const bubbleStyle = window.getComputedStyle(bubble);
            const bubbleVisible = !bubble.classList.contains('hidden') && parseFloat(bubbleStyle.opacity) > 0.1;
            const bRect = bubble.getBoundingClientRect();

            let nonTransparent = 0;
            let headTopGlobalY = null;
            let headTopLeftHalfY = null;
            let headTopRightHalfY = null;
            let headTopUnderBubbleY = null;
            let bubbleOverlapPixels = 0;

            const bLeftPx = Math.max(0, Math.floor(bRect.left * dpr));
            const bRightPx = Math.min(cw - 1, Math.ceil(bRect.right * dpr));
            const bTopPx = Math.max(0, Math.floor(bRect.top * dpr));
            const bBotPx = Math.min(ch - 1, Math.ceil(bRect.bottom * dpr));
            const halfPx = cw / 2;

            for (let y = 0; y < ch; y++) {
                const cssY = y / dpr;
                for (let x = 0; x < cw; x++) {
                    const a = data[(y * cw + x) * 4 + 3];
                    if (a <= 20) continue;
                    nonTransparent++;
                    if (headTopGlobalY === null) headTopGlobalY = cssY;
                    if (x < halfPx && headTopLeftHalfY === null) headTopLeftHalfY = cssY;
                    if (x >= halfPx && headTopRightHalfY === null) headTopRightHalfY = cssY;

                    if (bubbleVisible && x >= bLeftPx - Math.ceil(4 * dpr) && x <= bRightPx + Math.ceil(4 * dpr)) {
                        if (headTopUnderBubbleY === null) headTopUnderBubbleY = cssY;
                        if (x >= bLeftPx && x <= bRightPx && y >= bTopPx && y <= bBotPx && a > 24) {
                            bubbleOverlapPixels++;
                        }
                    }
                }
            }

            const rectObj = (el) => {
                const r = el.getBoundingClientRect();
                const st = window.getComputedStyle(el);
                return {
                    left: Number(r.left.toFixed(2)),
                    top: Number(r.top.toFixed(2)),
                    right: Number(r.right.toFixed(2)),
                    bottom: Number(r.bottom.toFixed(2)),
                    width: Number(r.width.toFixed(2)),
                    height: Number(r.height.toFixed(2)),
                    opacity: Number(parseFloat(st.opacity || '1').toFixed(2)),
                    display: st.display,
                };
            };

            const rectsOverlap = (a, b) =>
                a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0 &&
                a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

            const pomoVisible = !pomo.classList.contains('hidden');
            const pomoR = rectObj(pomo);
            const hudR = rectObj(hud);
            const hudButtons = Array.from(hud.querySelectorAll('button')).map((btn) => rectObj(btn));

            let hudButtonsOverlap = false;
            for (let i = 0; i < hudButtons.length; i++) {
                for (let j = i + 1; j < hudButtons.length; j++) {
                    if (rectsOverlap(hudButtons[i], hudButtons[j])) hudButtonsOverlap = true;
                }
            }

            const clearanceUnderBubblePx =
                bubbleVisible && headTopUnderBubbleY !== null
                    ? Number((headTopUnderBubbleY - bRect.bottom).toFixed(2))
                    : null;
            const clearanceGlobalPx =
                bubbleVisible && headTopGlobalY !== null
                    ? Number((headTopGlobalY - bRect.bottom).toFixed(2))
                    : null;

            const bubbleTopClip = bubbleVisible ? bRect.top < -0.5 : false;
            const bubbleLeftClip = bubbleVisible ? bRect.left < 0.5 : false;
            const bubbleRightClip = bubbleVisible ? bRect.right > vw - 0.5 : false;
            const bubbleTextOverflow = bubbleVisible
                ? bubble.scrollWidth > bubble.clientWidth + 1 || bubble.scrollHeight > bubble.clientHeight + 1
                : false;

            const pomoHudOverlap = pomoVisible && hudR.opacity > 0.1 ? rectsOverlap(pomoR, hudR) : false;
            const bubbleHudOverlap = bubbleVisible && hudR.opacity > 0.1 ? rectsOverlap(rectObj(bubble), hudR) : false;

            const failures = [];
            const warnings = [];

            if (nonTransparent < 1000) {
                failures.push(`canvas rendered too few pixels (${nonTransparent})`);
            }
            if (expectBubble && !bubbleVisible) {
                failures.push('expected #pet-bubble to be visible');
            }
            if (expectBubble && bubbleVisible) {
                if (bubbleTopClip) failures.push(`#pet-bubble clipped above top edge (top=${bRect.top.toFixed(1)})`);
                if (bubbleLeftClip || bubbleRightClip) {
                    failures.push(`#pet-bubble clipped horizontally (left=${bRect.left.toFixed(1)}, right=${bRect.right.toFixed(1)}, vw=${vw})`);
                }
                if (bubbleTextOverflow) {
                    warnings.push(`#pet-bubble scroll overflow (${bubble.scrollWidth}x${bubble.scrollHeight} vs ${bubble.clientWidth}x${bubble.clientHeight})`);
                }
                if (checkBubbleOcclusion) {
                    if (clearanceUnderBubblePx === null) {
                        failures.push('could not detect character head pixels beneath #pet-bubble');
                    } else if (clearanceUnderBubblePx < 0) {
                        failures.push(`#pet-bubble overlaps character head by ${Math.abs(clearanceUnderBubblePx)}px`);
                    } else if (clearanceUnderBubblePx < 4) {
                        warnings.push(`#pet-bubble clearance tight (${clearanceUnderBubblePx}px)`);
                    }
                    if (bubbleOverlapPixels > 0) {
                        failures.push(`${bubbleOverlapPixels} non-transparent canvas pixels fall inside #pet-bubble box`);
                    }
                    if (dualMode && (headTopLeftHalfY === null || headTopRightHalfY === null)) {
                        failures.push(`dual mode missing character pixels (left=${headTopLeftHalfY}, right=${headTopRightHalfY})`);
                    }
                }
            }
            if (expectPomodoro && !pomoVisible) {
                failures.push('expected #pomodoro-badge to be visible');
            }
            if (expectHud && hudR.opacity < 0.5) {
                warnings.push(`#pet-hud opacity low (${hudR.opacity}) during hover test`);
            }
            if (pomoHudOverlap) {
                failures.push(`#pomodoro-badge overlaps #pet-hud (pomo=${JSON.stringify(pomoR)}, hud=${JSON.stringify(hudR)})`);
            }
            if (hudButtonsOverlap) {
                failures.push('#pet-hud buttons overlap each other');
            }
            if (bubbleHudOverlap) {
                warnings.push('#pet-bubble overlaps #pet-hud');
            }

            return {
                viewport: { width: vw, height: vh },
                nonTransparentPixels: nonTransparent,
                headTopGlobalY: headTopGlobalY !== null ? Number(headTopGlobalY.toFixed(2)) : null,
                headTopLeftHalfY: headTopLeftHalfY !== null ? Number(headTopLeftHalfY.toFixed(2)) : null,
                headTopRightHalfY: headTopRightHalfY !== null ? Number(headTopRightHalfY.toFixed(2)) : null,
                headTopUnderBubbleY: headTopUnderBubbleY !== null ? Number(headTopUnderBubbleY.toFixed(2)) : null,
                bubbleVisible,
                bubbleRect: rectObj(bubble),
                bubbleOverlapPixels,
                clearanceUnderBubblePx,
                clearanceGlobalPx,
                pomodoroVisible: pomoVisible,
                pomodoroRect: pomoR,
                hudRect: hudR,
                pomoHudOverlap,
                hudButtonsOverlap,
                bubbleJaText: document.getElementById('bubble-ja')?.textContent || '',
                bubbleZhText: document.getElementById('bubble-zh')?.textContent || '',
                failures,
                warnings,
            };
        }""",
        {
            "expectBubble": expect_bubble,
            "checkBubbleOcclusion": check_bubble_occlusion,
            "dualMode": dual_mode,
            "expectPomodoro": expect_pomodoro,
            "expectHud": expect_hud,
        },
    )


def evaluate_settings_metrics(page: Page) -> dict[str, Any]:
    return page.evaluate(
        """() => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const docScrollW = document.documentElement.scrollWidth;
            const docScrollH = document.documentElement.scrollHeight;
            const hasHorizontalOverflow = docScrollW > vw + 1;
            const hasSubtitle = Boolean(document.querySelector('.subtitle'));

            const rectsOverlap = (a, b) =>
                a.width > 0 && a.height > 0 && b.width > 0 && b.height > 0 &&
                a.left < b.right - 0.5 && a.right > b.left + 0.5 &&
                a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;

            const topbar = document.querySelector('.topbar');
            const topbarRect = topbar ? topbar.getBoundingClientRect() : null;
            const tabs = Array.from(document.querySelectorAll('.tab')).map((el) => {
                const r = el.getBoundingClientRect();
                return { text: el.textContent?.trim(), left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
            });

            let tabsWrapRows = 0;
            if (tabs.length > 0) {
                const tops = new Set(tabs.map((t) => Math.round(t.top)));
                tabsWrapRows = tops.size;
            }
            let tabsOverflow = false;
            let tabsOverlap = false;
            for (let i = 0; i < tabs.length; i++) {
                if (tabs[i].right > vw + 1) tabsOverflow = true;
                for (let j = i + 1; j < tabs.length; j++) {
                    if (rectsOverlap(tabs[i], tabs[j])) tabsOverlap = true;
                }
            }

            const cards = Array.from(document.querySelectorAll('.char-card')).map((el) => {
                const r = el.getBoundingClientRect();
                return { height: Number(r.height.toFixed(2)), width: Number(r.width.toFixed(2)) };
            });
            const cardHeights = cards.map((c) => c.height);
            const cardMinH = cardHeights.length ? Math.min(...cardHeights) : 0;
            const cardMaxH = cardHeights.length ? Math.max(...cardHeights) : 0;
            const cardHeightDiff = Number((cardMaxH - cardMinH).toFixed(2));

            const settingRows = Array.from(document.querySelectorAll('.setting-row'));
            const squishedRows = [];
            for (const row of settingRows) {
                const rowR = row.getBoundingClientRect();
                const label = row.querySelector('span');
                const ctrl = row.querySelector('input, select, .action-row');
                if (label && ctrl) {
                    const lr = label.getBoundingClientRect();
                    const cr = ctrl.getBoundingClientRect();
                    if (rectsOverlap(lr, cr)) {
                        squishedRows.push(`overlap: ${label.textContent?.trim()}`);
                    }
                    if (cr.right > rowR.right + 2 || cr.right > vw - 2) {
                        squishedRows.push(`overflow: ${label.textContent?.trim()}`);
                    }
                }
            }

            const filterBars = Array.from(document.querySelectorAll('.filter-bar'));
            const filterClipped = filterBars.some((el) => el.getBoundingClientRect().right > vw + 1);

            const failures = [];
            const warnings = [];
            if (hasHorizontalOverflow) {
                failures.push(`horizontal overflow detected: scrollWidth=${docScrollW} > innerWidth=${vw}`);
            }
            if (hasSubtitle) {
                failures.push('regression: deleted .subtitle element reappeared in settings topbar');
            }
            if (tabsOverflow || tabsOverlap) {
                failures.push(`topbar tabs overflow (${tabsOverflow}) or overlap (${tabsOverlap})`);
            }
            if (tabsWrapRows > 1) {
                warnings.push(`topbar tabs wrapped onto ${tabsWrapRows} rows`);
            }
            if (filterClipped) {
                failures.push('filter bar clipped horizontally');
            }
            if (squishedRows.length > 0) {
                failures.push(`setting-row layout issues: ${squishedRows.join('; ')}`);
            }
            if (cardHeightDiff > 6) {
                warnings.push(`char-card height variance=${cardHeightDiff}px (min=${cardMinH}, max=${cardMaxH})`);
            }

            return {
                viewport: { width: vw, height: vh },
                scrollWidth: docScrollW,
                scrollHeight: docScrollH,
                hasHorizontalOverflow,
                hasSubtitle,
                topbarHeight: topbarRect ? Number(topbarRect.height.toFixed(2)) : null,
                tabsWrapRows,
                cardCount: cards.length,
                cardHeightDiff,
                squishedRows,
                statusBanner: document.querySelector('.status-banner')?.textContent?.trim() || null,
                failures,
                warnings,
            };
        }"""
    )


def record_result(
    results: list[dict[str, Any]],
    *,
    name: str,
    screenshot_path: Path,
    metrics: dict[str, Any],
    console_errors: list[str],
    page_errors: list[str],
    failed_requests: list[str],
    extra_failures: list[str] | None = None,
) -> None:
    failures = list(metrics.get("failures", []))
    if console_errors:
        failures.extend([f"console.error: {e}" for e in console_errors])
    if page_errors:
        failures.extend([f"pageerror: {e}" for e in page_errors])
    if failed_requests:
        failures.extend([f"http_error: {e}" for e in failed_requests])
    if extra_failures:
        failures.extend(extra_failures)

    status = "PASS" if not failures else "FAIL"
    results.append(
        {
            "name": name,
            "status": status,
            "screenshot": str(screenshot_path.relative_to(REPO_ROOT)),
            "failures": failures,
            "warnings": metrics.get("warnings", []),
            "metrics": metrics,
        }
    )
    tag = "PASS" if status == "PASS" else "FAIL"
    extra = ""
    if "clearanceUnderBubblePx" in metrics and metrics["clearanceUnderBubblePx"] is not None:
        extra = f" | clearance={metrics['clearanceUnderBubblePx']}px"
    elif "scrollWidth" in metrics:
        extra = f" | scrollW={metrics['scrollWidth']}/{metrics['viewport']['width']}"
    print(f"[{tag}] {name}{extra}", flush=True)
    for warn in metrics.get("warnings", []):
        print(f"       WARN: {warn}", flush=True)
    for fail in failures:
        print(f"       FAIL: {fail}", flush=True)


def run_pet_matrix(
    browser: Any,
    mock_source: str,
    base_url: str,
    out_dir: Path,
    results: list[dict[str, Any]],
    name_filter: str | None,
) -> None:
    pet_url = f"{base_url}/index.html"

    def should_run(name: str) -> bool:
        return not name_filter or name_filter in name

    layout_cases = [
        ("pet-layout-65-420x576", 420, 576, {"keyboardLayout": "65", "scale": 1.0, "dualMode": False}),
        ("pet-layout-98-480x586", 480, 586, {"keyboardLayout": "98", "scale": 1.0, "dualMode": False}),
        ("pet-layout-108-540x596", 540, 596, {"keyboardLayout": "108", "scale": 1.0, "dualMode": False}),
        ("pet-layout-dual-720x576", 720, 576, {"keyboardLayout": "65", "scale": 1.0, "dualMode": True}),
    ]
    for name, w, h, init_s in layout_cases:
        if not should_run(name):
            continue
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser, mock_source, pet_url, w, h, {"windowLabel": "main", "initialSettings": init_s}
        )
        try:
            wait_for_pet_render(page)
            page.wait_for_timeout(320)
            shot = out_dir / f"{name}.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_pet_metrics(
                page,
                expect_bubble=True,
                check_bubble_occlusion=True,
                dual_mode=bool(init_s["dualMode"]),
            )
            record_result(
                results, name=name, screenshot_path=shot, metrics=metrics, console_errors=cerr, page_errors=perr, failed_requests=freq
            )
        finally:
            ctx.close()

    scale_cases = [
        ("pet-scale-05-mini-210x288", 210, 288, 0.5),
        ("pet-scale-15-large-630x864", 630, 864, 1.5),
    ]
    for name, w, h, scale_val in scale_cases:
        if not should_run(name):
            continue
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser,
            mock_source,
            pet_url,
            w,
            h,
            {"windowLabel": "main", "initialSettings": {"keyboardLayout": "65", "scale": scale_val}},
        )
        try:
            wait_for_pet_render(page)
            page.hover("#pet-root")
            page.click("#btn-pomodoro")
            page.wait_for_timeout(320)
            shot = out_dir / f"{name}.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_pet_metrics(
                page,
                expect_bubble=True,
                check_bubble_occlusion=True,
                expect_pomodoro=True,
                expect_hud=True,
            )
            record_result(
                results, name=name, screenshot_path=shot, metrics=metrics, console_errors=cerr, page_errors=perr, failed_requests=freq
            )
        finally:
            ctx.close()

    if should_run("pet-bubble-long-cjk-420x576"):
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser,
            mock_source,
            pet_url,
            420,
            576,
            {
                "windowLabel": "main",
                "initialSettings": {
                    "activeCharacterId": "gbp-022",
                    "sedentaryReminderMin": 0.03,
                },
            },
        )
        try:
            wait_for_pet_render(page)
            page.hover("#pet-root")
            page.click("#btn-pomodoro")
            # Wait for WellnessManager 1s tick to fire sedentary reminder (~2-3s)
            page.wait_for_function(
                "() => (document.getElementById('bubble-ja')?.textContent || '').includes('連続作業')",
                timeout=6000,
            )
            page.wait_for_timeout(300)
            shot = out_dir / "pet-bubble-long-cjk-420x576.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_pet_metrics(
                page,
                expect_bubble=True,
                check_bubble_occlusion=True,
                expect_pomodoro=True,
                expect_hud=True,
            )
            record_result(
                results,
                name="pet-bubble-long-cjk-420x576",
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
            )
        finally:
            ctx.close()

    if should_run("pet-bubble-dual-seq-720x576"):
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser,
            mock_source,
            pet_url,
            720,
            576,
            {"windowLabel": "main", "initialSettings": {"dualMode": True}},
        )
        try:
            wait_for_pet_render(page)
            page.hover("#pet-root")
            page.click("#btn-pomodoro")
            page.evaluate("() => window.__BANDORI_MOCK__.emit('bandori:trigger-emotion', 'boop')")
            page.wait_for_timeout(320)
            shot = out_dir / "pet-bubble-dual-seq-720x576.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_pet_metrics(
                page,
                expect_bubble=True,
                check_bubble_occlusion=True,
                dual_mode=True,
                expect_pomodoro=True,
                expect_hud=True,
            )
            record_result(
                results,
                name="pet-bubble-dual-seq-720x576",
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
            )
        finally:
            ctx.close()

    if should_run("pet-action-typing-420x576"):
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser, mock_source, pet_url, 420, 576, {"windowLabel": "main"}
        )
        try:
            wait_for_pet_render(page)
            page.evaluate(
                """() => {
                    const emit = window.__BANDORI_MOCK__.emit;
                    const seq = [
                        { kind: 'key_down', side: 'left', keyId: 'w' },
                        { kind: 'key_down', side: 'right', keyId: 'j' },
                        { kind: 'key_down', side: 'left', keyId: 'a' },
                        { kind: 'key_down', side: 'right', keyId: 'enter' },
                        { kind: 'key_down', side: 'right', keyId: 'space' },
                        { kind: 'mouse_down', side: 'left', button: 'left' }
                    ];
                    for (const ev of seq) emit('bandori:input', ev);
                }"""
            )
            page.wait_for_timeout(160)
            shot = out_dir / "pet-action-typing-420x576.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_pet_metrics(page, expect_bubble=True, check_bubble_occlusion=True)
            record_result(
                results,
                name="pet-action-typing-420x576",
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
            )
        finally:
            ctx.close()

    if should_run("pet-action-gaze-corners-420x576"):
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser, mock_source, pet_url, 420, 576, {"windowLabel": "main"}
        )
        try:
            wait_for_pet_render(page)
            page.evaluate(
                """() => {
                    const emit = window.__BANDORI_MOCK__.emit;
                    emit('bandori:cursor', { x: 0, y: 0 });
                    emit('bandori:cursor', { x: 1680, y: 980 });
                }"""
            )
            page.wait_for_timeout(280)
            shot = out_dir / "pet-action-gaze-corners-420x576.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_pet_metrics(page, expect_bubble=True, check_bubble_occlusion=True)
            record_result(
                results,
                name="pet-action-gaze-corners-420x576",
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
            )
        finally:
            ctx.close()

    for emo in ("dizzy", "angry", "sleep"):
        name = f"pet-emotion-{emo}-420x576"
        if not should_run(name):
            continue
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser, mock_source, pet_url, 420, 576, {"windowLabel": "main"}
        )
        try:
            wait_for_pet_render(page)
            page.evaluate(
                "(emo) => window.__BANDORI_MOCK__.emit('bandori:trigger-emotion', emo)", emo
            )
            page.wait_for_timeout(320)
            shot = out_dir / f"{name}.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_pet_metrics(
                page,
                expect_bubble=True,
                # Dizzy spins stars above the head at drawH * 0.11; inspect visually without treating stars as head occlusion
                check_bubble_occlusion=(emo != "dizzy"),
            )
            record_result(
                results,
                name=name,
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
            )
        finally:
            ctx.close()


def run_settings_matrix(
    browser: Any,
    mock_source: str,
    base_url: str,
    out_dir: Path,
    results: list[dict[str, Any]],
    name_filter: str | None,
) -> None:
    settings_url = f"{base_url}/settings.html"

    def should_run(name: str) -> bool:
        return not name_filter or name_filter in name

    mixed_installed = [
        {"id": "gbp-001", "costumeId": "casual", "version": "2.0.0", "localDir": "C:/mock/001"},
        {"id": "gbp-019", "costumeId": "casual", "version": "1.0.0", "localDir": "C:/mock/019"},
    ]
    mixed_settings = {
        "activeCharacterId": "gbp-017",
        "dualMode": True,
        "partnerCharacterId": "gbp-022",
    }

    for w, h in ((680, 480), (860, 620)):
        name = f"settings-chars-all-{w}x{h}"
        if should_run(name):
            ctx, page, cerr, perr, freq = open_mocked_page(
                browser,
                mock_source,
                settings_url,
                w,
                h,
                {
                    "windowLabel": "settings",
                    "initialSettings": mixed_settings,
                    "installedCharacters": mixed_installed,
                },
            )
            try:
                page.wait_for_selector(".char-card")
                page.wait_for_timeout(150)
                shot = out_dir / f"{name}.png"
                page.screenshot(path=str(shot))
                metrics = evaluate_settings_metrics(page)
                extra: list[str] = []
                if metrics["cardCount"] != 40:
                    extra.append(f"expected 40 character cards, got {metrics['cardCount']}")
                record_result(
                    results,
                    name=name,
                    screenshot_path=shot,
                    metrics=metrics,
                    console_errors=cerr,
                    page_errors=perr,
                    failed_requests=freq,
                    extra_failures=extra,
                )
            finally:
                ctx.close()

    if should_run("settings-chars-bands-680x480"):
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser,
            mock_source,
            settings_url,
            680,
            480,
            {
                "windowLabel": "settings",
                "initialSettings": mixed_settings,
                "installedCharacters": mixed_installed,
            },
        )
        try:
            page.wait_for_selector(".char-card")
            extra_band_failures: list[str] = []
            for short_name in BAND_SHORT_NAMES:
                page.locator(".band-pills button", has_text=short_name).first.click()
                count = page.locator(".char-card").count()
                if count != 5:
                    extra_band_failures.append(f"band {short_name} expected 5 cards, got {count}")
            page.locator(".band-pills button", has_text="全部 (40)").click()
            page.locator("button.pill", has_text="设置双人搭档").click()
            page.locator("button.char-card", has_text="凑友希那").click()
            page.wait_for_selector(".status-banner")
            shot = out_dir / "settings-chars-bands-680x480.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_settings_metrics(page)
            record_result(
                results,
                name="settings-chars-bands-680x480",
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
                extra_failures=extra_band_failures,
            )
        finally:
            ctx.close()

    if should_run("settings-batch-50pct-860x620") or should_run("settings-batch-cancelled-860x620"):
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser,
            mock_source,
            settings_url,
            860,
            620,
            {
                "windowLabel": "settings",
                "downloadMode": "pause_at_half",
                "pauseAfterDownloads": 20,
            },
        )
        try:
            page.wait_for_selector(".char-card")
            page.locator("button.btn-primary", has_text="一键下载全部").click()
            page.wait_for_selector(".batch-progress")
            page.wait_for_function(
                "() => (document.querySelector('.batch-progress-head strong')?.textContent || '').includes('50%')",
                timeout=8000,
            )
            disabled_cards = page.locator(".char-card:disabled").count()
            shot_50 = out_dir / "settings-batch-50pct-860x620.png"
            page.screenshot(path=str(shot_50))
            metrics_50 = evaluate_settings_metrics(page)
            extra_50 = []
            if disabled_cards != 40:
                extra_50.append(f"expected all 40 char cards disabled during batch download, got {disabled_cards}")
            if should_run("settings-batch-50pct-860x620"):
                record_result(
                    results,
                    name="settings-batch-50pct-860x620",
                    screenshot_path=shot_50,
                    metrics=metrics_50,
                    console_errors=cerr,
                    page_errors=perr,
                    failed_requests=freq,
                    extra_failures=extra_50,
                )

            page.locator("button.btn-secondary", has_text="停止下载").click()
            page.evaluate("() => window.__BANDORI_MOCK__.releaseDownloadGate()")
            page.wait_for_function(
                "() => (document.querySelector('.status-banner')?.textContent || '').includes('已停止批量下载')",
                timeout=5000,
            )
            shot_cancel = out_dir / "settings-batch-cancelled-860x620.png"
            page.screenshot(path=str(shot_cancel))
            metrics_cancel = evaluate_settings_metrics(page)
            if should_run("settings-batch-cancelled-860x620"):
                record_result(
                    results,
                    name="settings-batch-cancelled-860x620",
                    screenshot_path=shot_cancel,
                    metrics=metrics_cancel,
                    console_errors=cerr,
                    page_errors=perr,
                    failed_requests=freq,
                )
        finally:
            ctx.close()

    if should_run("settings-batch-partial-fail-860x620"):
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser,
            mock_source,
            settings_url,
            860,
            620,
            {"windowLabel": "settings", "downloadMode": "partial_fail"},
        )
        try:
            page.wait_for_selector(".char-card")
            page.locator("button.btn-primary", has_text="一键下载全部").click()
            page.wait_for_function(
                "() => (document.querySelector('.status-banner')?.textContent || '').includes('批量下载完成')",
                timeout=12000,
            )
            shot = out_dir / "settings-batch-partial-fail-860x620.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_settings_metrics(page)
            record_result(
                results,
                name="settings-batch-partial-fail-860x620",
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
            )
        finally:
            ctx.close()

    if should_run("settings-batch-all-latest-860x620"):
        all_installed = [
            {"id": cid, "costumeId": "casual", "version": "2.0.0", "localDir": f"C:/mock/{cid}"}
            for cid in CHAR_IDS
        ]
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser,
            mock_source,
            settings_url,
            860,
            620,
            {"windowLabel": "settings", "installedCharacters": all_installed},
        )
        try:
            page.wait_for_selector(".char-card")
            page.wait_for_function(
                "() => (document.querySelector('button.btn-primary')?.textContent || '').includes('全部角色已是最新')",
                timeout=5000,
            )
            shot = out_dir / "settings-batch-all-latest-860x620.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_settings_metrics(page)
            record_result(
                results,
                name="settings-batch-all-latest-860x620",
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
            )
        finally:
            ctx.close()

    tab_cases = [
        ("companion", "陪伴体验", None),
        ("behavior", "交互与外观", None),
        ("updates", "更新与镜像", "检查程序更新"),
    ]
    for tab_slug, tab_label, action_btn_text in tab_cases:
        for w, h in ((680, 480), (860, 620)):
            name = f"settings-tab-{tab_slug}-{w}x{h}"
            if not should_run(name):
                continue
            ctx, page, cerr, perr, freq = open_mocked_page(
                browser,
                mock_source,
                settings_url,
                w,
                h,
                {"windowLabel": "settings", "initialSettings": mixed_settings},
            )
            try:
                page.wait_for_selector(".tab")
                page.locator("button.tab", has_text=tab_label).click()
                if action_btn_text:
                    page.locator("button.btn-primary", has_text=action_btn_text).click()
                    page.wait_for_selector(".update-box")
                page.wait_for_timeout(150)
                shot = out_dir / f"{name}.png"
                page.screenshot(path=str(shot))
                metrics = evaluate_settings_metrics(page)
                record_result(
                    results,
                    name=name,
                    screenshot_path=shot,
                    metrics=metrics,
                    console_errors=cerr,
                    page_errors=perr,
                    failed_requests=freq,
                )
            finally:
                ctx.close()

    if should_run("settings-behavior-focus-680x480"):
        ctx, page, cerr, perr, freq = open_mocked_page(
            browser,
            mock_source,
            settings_url,
            680,
            480,
            {"windowLabel": "settings", "initialSettings": mixed_settings},
        )
        try:
            page.wait_for_selector(".tab")
            page.locator("button.tab", has_text="交互与外观").click()
            range_input = page.locator('.setting-row input[type="range"]').first
            range_input.focus()
            page.keyboard.press("Tab")
            shot = out_dir / "settings-behavior-focus-680x480.png"
            page.screenshot(path=str(shot))
            metrics = evaluate_settings_metrics(page)
            record_result(
                results,
                name="settings-behavior-focus-680x480",
                screenshot_path=shot,
                metrics=metrics,
                console_errors=cerr,
                page_errors=perr,
                failed_requests=freq,
            )
        finally:
            ctx.close()


def main() -> int:
    parser = argparse.ArgumentParser(description="BandoriDesk Playwright UI & Pixel Gate Inspector")
    parser.add_argument("--out-dir", default=".overnight/inspect", help="Directory for screenshots and report.json")
    parser.add_argument("--url", default="", help="Optional running Vite server URL; starts temporary server if omitted")
    parser.add_argument("--only", choices=("all", "pet", "settings"), default="all")
    parser.add_argument("--filter", default="", help="Run only scenarios whose name contains this substring")
    parser.add_argument("--gate", action="store_true", help="Exit non-zero if any scenario fails")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    if not out_dir.is_absolute():
        out_dir = REPO_ROOT / out_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    mock_source = MOCK_SCRIPT_PATH.read_text(encoding="utf-8")
    vite_proc: subprocess.Popen[bytes] | None = None
    base_url = args.url.rstrip("/")

    results: list[dict[str, Any]] = []
    try:
        if not base_url:
            port = find_free_port()
            vite_proc = start_vite_server(port)
            base_url = f"http://127.0.0.1:{port}"
            wait_for_http_ready(f"{base_url}/index.html")

        name_filter = args.filter.strip() or None
        with sync_playwright() as p:
            browser = launch_browser(p)
            try:
                if args.only in ("all", "pet"):
                    run_pet_matrix(browser, mock_source, base_url, out_dir, results, name_filter)
                if args.only in ("all", "settings"):
                    run_settings_matrix(browser, mock_source, base_url, out_dir, results, name_filter)
            finally:
                browser.close()
    finally:
        stop_vite_server(vite_proc)

    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = sum(1 for r in results if r["status"] != "PASS")
    summary = {
        "total": len(results),
        "passed": passed,
        "failed": failed,
        "outDir": str(out_dir.relative_to(REPO_ROOT)),
        "scenarios": results,
    }
    report_path = out_dir / "report.json"
    report_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSummary: {passed}/{len(results)} passed, {failed} failed -> {report_path}")

    if args.gate and (failed > 0 or len(results) == 0):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

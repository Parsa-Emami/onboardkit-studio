"""Run with Python Playwright against a local Pages-style subpath."""
import json
import os
from pathlib import Path
from urllib.parse import urljoin, urlparse

from playwright.sync_api import expect, sync_playwright

base = os.environ.get("ONBOARDKIT_URL", "http://localhost:8080/")
origin = urlparse(base).netloc

with sync_playwright() as p:
    launch = {}
    if os.environ.get("CHROMIUM_PATH"):
        launch["executable_path"] = os.environ["CHROMIUM_PATH"]
    browser = p.chromium.launch(**launch)
    studio = browser.new_context(viewport={"width": 1440, "height": 1080}, permissions=["clipboard-read", "clipboard-write"])
    client = browser.new_context()
    errors = []
    unexpected = []

    def observe(page):
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: unexpected.append(r.url) if r.method != "GET" or urlparse(r.url).netloc != origin else None)
        page.set_default_timeout(5500)
        return page

    page = observe(studio.new_page())
    reader = observe(client.new_page())
    page.goto(base)
    expect(page.get_by_role("heading", name="Fieldwork web refresh")).to_be_visible()
    if os.environ.get("DESIGN_SCREENSHOT_DIR"):
        folder = Path(os.environ["DESIGN_SCREENSHOT_DIR"])
        folder.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=folder / "desktop.png", full_page=True)

    def goto_view(name):
        page.get_by_role("navigation").get_by_role("button", name=name, exact=True).click()

    def create(client_name, project):
        page.get_by_role("button", name="New workspace", exact=True).click()
        dialog = page.get_by_role("dialog", name="Create a workspace")
        dialog.get_by_label("Client organization").fill(client_name)
        dialog.get_by_label("Project name").fill(project)
        dialog.get_by_role("button", name="Create workspace").click()
        expect(page.get_by_role("heading", name=project, exact=True)).to_be_visible()

    create("Atlas Studio", "Atlas portal")
    page.get_by_label("Private studio notes").fill("KEEP-ATLAS-PRIVATE")
    page.get_by_label("Billable line items").fill("KEEP-BILLING-PRIVATE")
    page.get_by_label("Next step for the client").fill("Review the wireframes.")
    page.get_by_label("Project phase").select_option("review")
    goto_view("Overview")
    page.get_by_role("checkbox", name="Confirm the brief").check()
    expect(page.get_by_text("1 of 6 steps")).to_be_visible()
    goto_view("Operations")
    page.get_by_role("button", name="New record +", exact=True).click()
    page.get_by_role("combobox", name="Type", exact=True).select_option("task")
    page.get_by_label("Title", exact=True).fill("Review draft")
    page.get_by_label("Details", exact=True).fill("OWNER-ONLY-RECORD")
    page.get_by_role("button", name="Save record", exact=True).click()
    expect(page.get_by_role("heading", name="Review draft")).to_be_visible()
    page.get_by_role("button", name="Edit Review draft").click()
    page.get_by_label("Title", exact=True).fill("Review revised draft")
    page.get_by_role("button", name="Save record", exact=True).click()
    expect(page.get_by_role("heading", name="Review revised draft")).to_be_visible()
    goto_view("Client updates")
    page.get_by_label("Message for the client").fill("Ready for review. <b>Not executable.</b>")

    def write_update():
        page.get_by_role("button", name="Review client view").click()
        dialog = page.get_by_role("dialog", name="Review the handoff")
        expect(dialog.get_by_text("KEEP-ATLAS-PRIVATE")).to_have_count(0)
        expect(dialog.get_by_text("KEEP-BILLING-PRIVATE")).to_have_count(0)
        with page.expect_download() as d:
            dialog.get_by_role("button", name="Download encrypted update").click()
        key = dialog.get_by_label("Unlock key · send separately").input_value()
        assert len(key) == 43
        assert key not in page.url
        data = Path(d.value.path()).read_bytes()
        assert key.encode() not in data
        assert b"KEEP-ATLAS-PRIVATE" not in data
        assert b"Atlas portal" not in data
        dialog.get_by_role("button", name="Copy message for client").click()
        copied = page.evaluate("navigator.clipboard.readText()")
        assert "client.html" in copied and key not in copied
        dialog.get_by_role("button", name="Close update preview").click()
        return key, data

    key_a, packet_a = write_update()
    page.get_by_role("button", name="Mark sent for update 1", exact=True).click()
    expect(page.locator("#history").get_by_text("Marked sent ", exact=False)).to_be_visible()
    create("Birch House", "Birch launch")
    page.get_by_label("Next step for the client").fill("Choose a launch date.")
    goto_view("Client updates")
    expect(page.get_by_text("No handoffs prepared yet.", exact=False)).to_be_visible()
    page.get_by_label("Message for the client").fill("Draft plan delivered.")
    key_b, _ = write_update()

    reader.goto(urljoin(base, "client.html"))
    reader.get_by_label("Encrypted update file").set_input_files({"name":"atlas.okit","mimeType":"application/json","buffer":packet_a})
    update_key = reader.get_by_label("Unlock key", exact=True)
    update_key.fill(key_b)
    reader.get_by_role("button", name="Open update").click()
    expect(reader.get_by_role("alert")).to_contain_text("Could not open this update")
    update_key.fill(key_a)
    reader.get_by_role("button", name="Open update").click()
    expect(reader.get_by_role("heading", name="Atlas portal")).to_be_visible()
    expect(reader.get_by_text("Review the wireframes.")).to_be_visible()
    expect(reader.get_by_text("Ready for review. <b>Not executable.</b>", exact=True)).to_be_visible()
    expect(reader.locator("#reader-content b")).to_have_count(0)
    assert reader.evaluate("localStorage.length") == 0
    assert reader.evaluate("sessionStorage.length") == 0
    expect(reader.get_by_text("OWNER-ONLY-RECORD")).to_have_count(0)
    reader.get_by_role("button", name="New feedback item +", exact=True).click()
    reader.get_by_label("Title", exact=True).fill("Clarify schedule")
    reader.get_by_label("Details", exact=True).fill("Could we review on Monday?")
    reader.get_by_role("button", name="Save record", exact=True).click()
    reader.get_by_role("button", name="Edit Clarify schedule").click()
    reader.get_by_label("Title", exact=True).fill("Clarify launch schedule")
    reader.get_by_role("button", name="Save record", exact=True).click()
    reader.get_by_role("button", name="New feedback item +", exact=True).click()
    reader.get_by_label("Title", exact=True).fill("Discard this draft")
    reader.get_by_role("button", name="Save record", exact=True).click()
    reader.once("dialog", lambda dialog: dialog.accept())
    reader.get_by_role("button", name="Delete Discard this draft").click()
    expect(reader.get_by_role("heading", name="Discard this draft")).to_have_count(0)
    with reader.expect_download() as d:
        reader.get_by_role("button", name="Download encrypted response").click()
    response_key = reader.get_by_label("Response unlock key · send separately").input_value()
    response_packet = Path(d.value.path()).read_bytes()
    assert len(response_key) == 43 and response_key.encode() not in response_packet
    assert b"Clarify launch schedule" not in response_packet
    assert reader.evaluate("localStorage.length") == 0
    reader.once("dialog", lambda dialog: dialog.accept())
    reader.get_by_role("button", name="Close update").click()
    expect(update_key).to_have_value("")
    expect(reader.get_by_role("heading", name="Atlas portal")).to_have_count(0)

    page.get_by_role("searchbox", name="Find a workspace").fill("atlas")
    expect(page.locator("#client-list button").filter(has_text="Birch House")).to_have_count(0)
    page.locator("#client-list button").filter(has_text="Atlas Studio").click()
    goto_view("Operations")
    expect(page.get_by_role("heading", name="Review revised draft")).to_be_visible()
    page.get_by_label("Response file").set_input_files({"name":"response.okit-response","mimeType":"application/json","buffer":response_packet})
    page.get_by_label("Response unlock key", exact=True).fill(response_key)
    page.get_by_role("button", name="Review response").click()
    page.get_by_role("button", name="Import 1 new feedback item(s)").click()
    expect(page.get_by_role("heading", name="Clarify launch schedule")).to_be_visible()
    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Delete Review revised draft").click()
    expect(page.get_by_role("heading", name="Review revised draft")).to_have_count(0)
    page.reload()
    expect(page.get_by_role("heading", name="Atlas portal")).to_be_visible()
    goto_view("Operations")
    expect(page.get_by_role("heading", name="Clarify launch schedule")).to_be_visible()
    expect(page.get_by_role("heading", name="Review revised draft")).to_have_count(0)
    goto_view("Client updates")
    expect(page.get_by_role("button", name="Undo sent for update 1")).to_be_visible()
    goto_view("Documents")
    page.get_by_role("searchbox", name="Search documents").fill("invoice")
    page.get_by_role("button", name="Preview Invoice").click()
    expect(page.get_by_role("dialog", name="Invoice")).to_contain_text("KEEP-BILLING-PRIVATE")
    page.keyboard.press("Escape")

    page.get_by_role("button", name="Data", exact=True).click()
    with page.expect_download() as d:
        page.get_by_role("button", name="Export all workspaces").click()
    backup = Path(d.value.path()).read_bytes()
    assert len(json.loads(backup)["clients"]) == 3
    assert key_a.encode() not in backup and key_b.encode() not in backup
    page.get_by_role("button", name="Delete selected workspace").click()
    page.get_by_role("button", name="Cancel", exact=True).click()
    page.get_by_label("Choose a backup").set_input_files({"name":"restore.json","mimeType":"application/json","buffer":backup})
    page.get_by_role("button", name="Review and replace").click()
    page.get_by_role("button", name="Confirm", exact=True).click()
    expect(page.get_by_role("heading", name="Atlas portal")).to_be_visible()

    page.get_by_role("button", name="Switch to light theme").click()
    expect(page.locator("html")).to_have_attribute("data-theme","light")
    for width in [320, 390, 768, 1440]:
        page.set_viewport_size({"width":width,"height":960})
        for view in ["Overview", "Project", "Documents", "Operations", "Client updates"]:
            goto_view(view)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width,view)
        if width == 390 and os.environ.get("DESIGN_SCREENSHOT_DIR"):
            goto_view("Overview")
            page.screenshot(path=folder / "mobile.png", full_page=True)

    assert not errors, errors
    assert not unexpected, unexpected
    print("Browser passed: multi-client isolation, restore, revision tracking, encrypted recipient handoff, wrong-key rejection, no reader persistence, no outbound requests, owner and client CRUD, encrypted response import, and four layout widths.")

(async () => {
  const {
    list,
    escape: e,
    num,
    fmt,
    table,
    applyUpdate,
    scorecard,
    manhattan,
    comparison,
    wagon,
    codePath,
    directoryMatches,
    directoryRoute,
    matchAges,
  } = await import("/view.mjs");
  const content = document.querySelector("#content"),
    connection = document.querySelector("#connection");
  let connected = false,
    selectedInnings = null,
    tab = "score",
    current = null,
    lastMessage = 0,
    search = "",
    age = "",
    shown = 50,
    directory = null;
  let matchId = new URLSearchParams(location.search).get("match");
  content.innerHTML =
    '<h1>Boundary Cricket · Live scores</h1><section class="card"><h2>Waiting for the score service</h2><p>Published matches will appear when the connection is established.</p><p class="muted">If this message remains, the database may be unavailable or its setup may still be in progress.</p><button id="reload">Try again</button></section>';
  content.querySelector("#reload").onclick = () => location.reload();

  function status() {
    connection.textContent =
      navigator.onLine === false
        ? "You are offline. Showing the last received score."
        : connected
          ? "Connected to score service · The scorer needs internet to send new deliveries."
          : "Reconnecting to score service… Last received scores may be out of date.";
  }
  function stream(url, onData) {
    let state = null;
    const source = new EventSource(url);
    source.onopen = () => {
      connected = true;
      lastMessage = Date.now();
      status();
    };
    source.onerror = () => {
      connected = false;
      status();
    };
    source.addEventListener("put", (event) => {
      try {
        const d = JSON.parse(event.data);
        state = applyUpdate(state, d.path, d.data);
        lastMessage = Date.now();
        onData(state);
      } catch {
        connection.textContent = "Could not read the published score.";
      }
    });
    source.addEventListener("patch", (event) => {
      try {
        const d = JSON.parse(event.data);
        for (const [key, value] of Object.entries(d.data ?? {}))
          state = applyUpdate(
            state,
            (d.path === "/" ? "" : d.path) + "/" + key,
            value,
          );
        lastMessage = Date.now();
        onData(state);
      } catch {
        connection.textContent = "Could not read the published update.";
      }
    });
    for (const type of ["cancel", "auth_revoked"])
      source.addEventListener(type, () => {
        source.close();
        connected = false;
        if (matchId) renderMatch(null);
        connection.textContent =
          "Score access is unavailable. Please contact the scorer.";
      });
    window.addEventListener("pagehide", () => source.close(), { once: true });
  }
  function updated(timestamp) {
    return timestamp
      ? new Date(timestamp).toLocaleString()
      : "Waiting for first upload";
  }
  function renderCatalog(data) {
    const records = directoryMatches(data, search, age);
    const ages = [
      ...new Set(
        Object.values(data ?? {})
          .filter(Boolean)
          .flatMap(matchAges),
      ),
    ].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    const title = directory
      ? directory.name + (directory.location ? " · " + directory.location : "")
      : "All Boundary Cricket matches";
    const code = directory?.code ?? "bc-live";
    content.innerHTML =
      `<h1>${e(title)}</h1><p class="muted">Permanent code: <strong>${e(code.toUpperCase())}</strong> · Newest match date first</p>${directory?.schoolCode ? `<p><a href="/school/${encodeURIComponent(directory.schoolCode)}">Linked school page</a></p>` : ""}<label for="search">Find a team or school</label><input id="search" type="search" placeholder="School or team name"><label for="age">Age group</label><select id="age"><option value="">All age groups</option>${ages.map((a) => `<option value="${a}" ${a === age ? "selected" : ""}>Under ${Number(a.slice(1))}</option>`).join("")}</select>` +
      (records
        .slice(0, shown)
        .map(
          ([id, m]) =>
            `<article class="card"><span class="status">${m.visibility === "private" ? "Private · score summary · " : ""}${m.status === "completed" ? "Completed" : m.broadcastPaused ? "Broadcast paused" : "Live / in progress"}</span><h3>${e(m.home)} vs ${e(m.away)}</h3><p>${e(m.date)} · ${matchAges(m).map(e).join(" / ")}</p><p class="score">${num(m.runs)} / ${num(m.wickets)}</p><p>${e(m.batting)} · ${e(m.overs)} overs</p>${m.result ? `<p>${e(m.result)}</p>` : ""}<p class="muted">${m.broadcastPaused && m.status !== "completed" ? "Last shared score · " : ""}Last update: ${e(updated(m.updatedAt))}</p>${m.visibility === "private" ? "<p>Player details are available in the app to people linked to either team.</p>" : `<a class="button" href="/?match=${encodeURIComponent(id)}">Scorecard & statistics</a>`}</article>`,
        )
        .join("") || "<p>No published matches match this selection.</p>") +
      `<p class="muted">${records.length} matching published matches. Only matches shared by a scorer appear here.</p>${records.length > shown ? '<button id="more">Show more matches</button>' : ""}<a href="/">Main match directory · BC-LIVE</a>`;
    const input = content.querySelector("#search");
    input.value = search;
    input.oninput = () => {
      const cursor = input.selectionStart;
      search = input.value;
      shown = 50;
      renderCatalog(data);
      const replacement = content.querySelector("#search");
      replacement.focus();
      replacement.setSelectionRange(cursor, cursor);
    };
    content.querySelector("#age").onchange = (event) => {
      age = event.target.value;
      shown = 50;
      renderCatalog(data);
    };
    const more = content.querySelector("#more");
    if (records.length > shown && more)
      more.onclick = () => {
        shown += 50;
        renderCatalog(data);
      };
  }
  function renderMatch(data) {
    current = data;
    if (!data) {
      content.innerHTML =
        '<h1>Match unavailable</h1><p>This match has not been published yet, or the scorer has removed it.</p><a href="/">All matches</a>';
      return;
    }
    const innings = list(data.innings),
      index = Math.min(selectedInnings ?? data.index, innings.length - 1),
      s = innings[index];
    if (!s) {
      content.innerHTML = "<p>Waiting for the opening players.</p>";
      return;
    }
    let out = `<h1>${e(data.home)} vs ${e(data.away)}</h1><p>${e(data.venue)} · ${e(data.date)}</p><section class="card"><span class="status">${data.status === "completed" ? "Completed" : data.broadcastPaused ? "Broadcast paused" : "Live / in progress"} · Innings ${num(data.index + 1)}</span><p class="score">${num(innings[data.index]?.runs)} / ${num(innings[data.index]?.wickets)}</p><p>${e(innings[data.index]?.team)} · ${e(innings[data.index]?.overs)} / ${num(data.oversLimit)} overs</p>${data.result ? `<p><strong>${e(data.result)}</strong></p>` : ""}<p class="muted">${data.broadcastPaused && data.status !== "completed" ? "Broadcast paused. This is the last shared score. " : ""}Last score update: ${e(updated(data.updatedAt))}</p></section><nav aria-label="Innings">`;
    innings.forEach(
      (item, i) =>
        (out += `<button data-innings="${i}" aria-pressed="${i === index}">${e(item.team)} · Innings ${i + 1}</button>`),
    );
    out +=
      '</nav><nav aria-label="Match view">' +
      ["score", "stats", "overs"]
        .map(
          (t) =>
            `<button data-tab="${t}" aria-pressed="${t === tab}">${{ score: "Scorecard", stats: "Statistics", overs: "Ball by ball" }[t]}</button>`,
        )
        .join("") +
      "</nav>";
    if (tab === "score")
      out += '<section class="card">' + scorecard(s) + "</section>";
    if (tab === "stats")
      out += `<section class="card"><h2>${e(s.team)} · Manhattan</h2>${manhattan(s, data.oversLimit)}</section><section class="card"><h2>Run comparison</h2>${comparison(innings, data.oversLimit)}</section><section class="card"><h2>Wagon wheel · saved bat runs</h2>${wagon(s.shots)}<p>${list(s.shots).length} recorded directions${data.initials ? " · Player initials" : ""}</p></section>`;
    if (tab === "overs")
      out +=
        list(s.oversDetail)
          .slice()
          .reverse()
          .map(
            (o) =>
              `<section class="card"><h2>Over ${num(o.number)} · ${num(o.runs)} runs · ${num(o.wickets)} wickets</h2><p>${o.endedEarly ? "Ended early" : o.complete ? "Complete" : "This over"}</p><div class="balls">${list(
                o.balls,
              )
                .map(
                  (b) =>
                    `<span class="ball ${String(b).startsWith("W ") ? "wicket" : ""}">${e(b)}</span>`,
                )
                .join("")}</div></section>`,
          )
          .join("") || "<p>No deliveries yet.</p>";
    content.innerHTML = out;
    content.querySelectorAll("[data-innings]").forEach(
      (b) =>
        (b.onclick = () => {
          selectedInnings = Number(b.dataset.innings);
          renderMatch(current);
        }),
    );
    content.querySelectorAll("[data-tab]").forEach(
      (b) =>
        (b.onclick = () => {
          tab = b.dataset.tab;
          renderMatch(current);
        }),
    );
  }
  try {
    const config = await fetch("/config.json", { cache: "no-store" }).then(
      (r) => {
        if (!r.ok) throw Error();
        return r.json();
      },
    );
    if (
      !/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(
        config.databaseURL,
      )
    )
      throw Error("Firebase setup is not complete yet.");
    const codeForm = document.querySelector("#code-form");
    if (codeForm?.addEventListener)
      codeForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const path = codePath(document.querySelector("#directory-code").value);
        if (path) location.assign(path);
        else
          document.querySelector("#code-error").textContent =
            "Enter SCH-…, SCR-… or BC-LIVE.";
      });
    const route = directoryRoute(location.pathname);
    if (/^\/(school|scorer|code)\//.test(location.pathname) && !route)
      throw Error("This school or scorer code is invalid.");
    if (route && route.kind !== "code") {
      const response = await fetch(
        `${config.databaseURL.replace(/\/$/, "")}/directory/${route.code}.json`,
      );
      if (!response.ok)
        throw Error("Could not load this directory. Please retry.");
      const record = await response.json();
      if (!record || record.kind !== route.kind)
        throw Error("This school or scorer code was not found.");
      directory = { ...record, code: route.code };
    }
    const shortPath = location.pathname.match(/^\/m\/([a-z0-9]{10})\/?$/);
    if (location.pathname.startsWith("/m/") && !shortPath)
      throw Error("This short match link is invalid.");
    if (shortPath) {
      const response = await fetch(
        `${config.databaseURL.replace(/\/$/, "")}/links/${shortPath[1]}.json`,
      );
      if (!response.ok)
        throw Error("Could not open this short link. Please try again.");
      matchId = await response.json();
      if (typeof matchId !== "string")
        throw Error(
          "This match link was not found. Ask the scorer for a new link.",
        );
    }
    if (matchId && !/^[a-z0-9-]{8,120}$/.test(matchId))
      throw Error("This match link is invalid.");
    const base = config.databaseURL.replace(/\/$/, "");
    if (matchId)
      stream(
        `${base}/${matchId.startsWith("live-") ? "openLive/matches/" + encodeURIComponent(matchId) + "/score" : "matches/" + encodeURIComponent(matchId)}.json`,
        renderMatch,
      );
    else {
      let legacyCatalog = {}, newCatalog = {};
      stream(
        `${base}/${directory ? `${directory.kind === "school" ? "schoolMatches" : "scorerMatches"}/${directory.code}` : "catalog"}.json?orderBy=%22date%22`,
        (data) => { legacyCatalog = data ?? {}; renderCatalog({ ...legacyCatalog, ...newCatalog }); },
      );
      if (!directory) stream(`${base}/openLive/catalog.json?orderBy=%22date%22`, (data) => { newCatalog = data ?? {}; renderCatalog({ ...legacyCatalog, ...newCatalog }); });
    }
    window.addEventListener("online", status);
    window.addEventListener("offline", status);
  } catch (error) {
    connection.textContent = "Not connected";
    content.innerHTML = `<h1>Boundary Cricket</h1><p>${e(error.message || "Could not load the website configuration. Please reload when connected.")}</p>`;
  }
})();

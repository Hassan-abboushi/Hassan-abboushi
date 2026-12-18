// My Day: tasks to tick, work mail from Gmail, and dated commitments.
// Edit these two lists to change what the widget shows. Dates are "YYYY-MM-DD".
const TASKS = [
  { id: "t1", name: "Plan next week" },
  { id: "t2", name: "Go to the gym" },
  { id: "t3", name: "Pay the bills" },
  { id: "t4", name: "Call the family" },
  { id: "t5", name: "Read 20 pages" },
];
const COMMITMENTS = [];   // e.g. { name: "Team meeting", date: "2027-01-12" }
// Work and business mail only: no promotions, social or forum mail, no automatic senders, no codes, receipts or offers.
const QUERY = "in:inbox newer_than:14d -category:(promotions OR social OR forums) -from:(noreply OR no-reply OR donotreply OR do-not-reply OR newsletter OR marketing) -subject:(code OR verification OR verify OR OTP OR \"sign-in\" OR \"sign in\" OR password OR receipt OR sale OR discount OR offer OR deal OR newsletter)", MAX = 12, EVERY = 15, LATE = (EVERY - 1) * 60000;

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const sayIn = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const { well, ink, gray, accent, muted, t, second, main, quiet, round, root } = system({ ground: "#121214", well: "#232326", ink: "#FFFFFF", gray: "#FFFFFFB3", accent: "#F4CE23", muted: "#FFFFFF8C" });
const ON = "#1A1600", LEFT = { maxWidth: "infinity", frameAlign: "leading" }, base = { ...root, design: "rounded" };
const SECTIONS = ["tasks", "mail", "dates"];
const str = v => (typeof v === "string" ? v : "");

// Cleared mails stay hidden by their thread id; Gmail itself is never changed.
const mailsOf = (r, hidden) => {
  const d = r.data;
  if (d && typeof d === "object" && !Array.isArray(d) && d.threads === undefined && !d.nextPageToken) return { list: [], more: false };
  if (!d || !Array.isArray(d.threads)) throw new Error("search_threads gave another shape");
  const all = d.threads.filter(x => x && x.id && !hidden.includes(String(x.id))), list = all.slice(0, MAX).map(x => {
    const m = (Array.isArray(x.messages) && x.messages[0]) || {}, who = Array.isArray(m.addressDisplayNames) && m.addressDisplayNames[0];
    const url = str(x.viewUrl).startsWith("https://mail.google.com/") ? x.viewUrl : null;
    return { id: String(x.id), from: str(who && who.displayName) || str(m.sender).replace(/@.*/, "") || "Unknown sender", subject: str(m.subject) || "(no subject)", date: str(m.date), unread: Array.isArray(m.labelIds) && m.labelIds.includes("UNREAD"), url };
  });
  return { list, more: list.length >= MAX && (all.length > MAX || !!d.nextPageToken) };
};
const viewOf = ctx => (SECTIONS.includes((ctx.state.view || {})[ctx.family]) ? ctx.state.view[ctx.family] : "tasks");
const nextOf = v => SECTIONS[(SECTIONS.indexOf(v) + 1) % 3];
const upcoming = ctx => { const today = dayOf(ctx.now, ctx.timeZone);
  return COMMITMENTS.map((c, i) => ({ id: "d" + i, name: c.name, day: dayOf(c.date, ctx.timeZone) })).filter(c => c.day >= today).sort((a, b) => a.day - b.day).map(c => ({ ...c, n: c.day - today })); };
const tasksOf = s => TASKS.filter(x => !(s.gone || []).includes(x.id));
const tasksLeft = s => tasksOf(s).filter(x => !(s.done || {})[x.id]).length;
const mailCount = s => s.mails.length + (s.more ? "+" : "");
const title = (ctx, v, short) => { const s = ctx.state, left = tasksLeft(s), k = upcoming(ctx).length;
  if (v === "tasks") return !tasksOf(s).length ? "Tasks" : left === 0 ? "All done" : count(left, "task") + (short ? "" : " left");
  if (v === "mail") return s.mails.length ? mailCount(s) + (short ? (s.mails.length === 1 && !s.more ? " mail" : " mails") : " work mails") : "Work mail";
  return k ? count(k, "date") + (short ? "" : " ahead") : "Dates"; };

// The motif: a tear-off calendar leaf, the month on a yellow band over the day.
const leaf = (ctx, day, w, h, size = 17) => VStack({ spacing: 0, width: w, height: h, background: well, cornerRadius: 10 },
  t(sayDay(day, ctx.locale, { month: "short" }), 13, "bold", { color: ON, width: w, height: 18, background: accent }),
  t(partsOf(day).n, size, "bold", { maxHeight: "infinity" }));

const taskRow = (ctx, x, rh, sz) => { const on = !!(ctx.state.done || {})[x.id];
  return Toggle({ isOn: on, action: "tick", args: { id: x.id }, style: "check", tint: accent, height: rh, ...LEFT },
    t(x.name, sz, on ? "regular" : "semibold", { color: on ? muted : ink, lineLimit: 2, textAlign: "leading", ...LEFT })); };
const mailRow = (ctx, m, rh, sz) => { const d = dayOf(m.date, ctx.timeZone);
  const body = HStack({ spacing: 8, height: rh, ...LEFT },
    Circle({ fill: accent, width: 8, height: 8, hidden: !m.unread }),
    VStack({ align: "leading", spacing: sz > 13 ? 6 : 4, ...LEFT },
      HStack({ spacing: 6, ...LEFT }, t(m.from, sz, "semibold", { privacy: true, ...LEFT }), isNaN(d) ? null : t(sayDay(d, ctx.locale, { month: "short", day: "numeric" }), sz, "regular", { color: muted, fixedSize: true })),
      second(m.subject, sz, { privacy: true, lineLimit: rh >= 66 ? 2 : 1, textAlign: "leading", ...LEFT })));
  return m.url ? Link(m.url, body) : body; };
const dateRow = (ctx, c, rh, sz) => HStack({ spacing: 12, height: rh, ...LEFT }, leaf(ctx, c.day, 40, 44),
  VStack({ align: "leading", spacing: 4, ...LEFT }, t(c.name, sz, "semibold", LEFT), second(sayDay(c.day, ctx.locale) + " · " + sayIn(c.n), sz, LEFT)));

const nav = (ctx, v) => round("caret-right", v === "tasks" ? "Show mail" : v === "mail" ? "Show dates" : "Show tasks", "next", {}, { frameAlign: "trailing" });
const refresh = Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh mail", font: 17, color: gray, width: 32, height: 32, frameAlign: "trailing" }));
// Clear empties a section: tasks and mails are hidden on the widget, with Undo. The dates have none: its slot stays, unseen.
const clear = (ctx, v) => quiet("Clear", v === "mail" ? "clearMail" : "clearTasks", {}, { font: 13, width: 64, padding: 0,
  hidden: v === "dates" || (v === "tasks" ? !tasksOf(ctx.state).length : !ctx.state.mails.length) });

// One section's body: its rows, or a calm state in their place, with the buttons that state needs.
const empty = (ctx, v) => { const s = ctx.state, failed = !!ctx.loadError && ctx.now - s.at > LATE, small = ctx.family === "small";
  if (v === "tasks" && !tasksOf(s).length) return s.undoTasks ? ["list-checks", "Tasks cleared", [["Undo", "undoTasks", "arrow-bend-up-left"]]] : ["list-checks", "No tasks", []];
  if (v === "tasks" && tasksLeft(s) === 0) return ["check-circle", "All done", small ? [["Reset", "reset"]] : [["Start over", "reset", "arrow-counter-clockwise"], ["Clear", "clearTasks"]]];
  if (v === "mail" && !s.mails.length) return failed ? ["cloud-slash", "No mail now", []] : !s.at ? ["envelope", "Opening mail", []]
    : s.undoMail ? ["envelope-open", "Mail cleared", [["Undo", "undoMail", "arrow-bend-up-left"]]] : ["envelope-open", "No work mail", []];
  if (v === "dates" && !upcoming(ctx).length) return ["calendar", "No dates yet", []];
  return null; };
const blank = (ctx, v, [icon, big, acts]) => { const f = ctx.family, small = f === "small";
  if (small) return VStack({ spacing: 0, ...FULL },
    HStack({ height: 32, ...LEFT }, t(title(ctx, v, true), 17, "bold", { minScale: 0.8, ...LEFT })),
    Spacer({ minLength: 0 }),
    HStack({ spacing: 8, ...LEFT }, Icon(icon, { font: 20, style: "duotone", color: ink, fill: accent }), t(big, 15, "semibold", { lineLimit: 2, ...LEFT })),
    Spacer({ minLength: 0 }),
    HStack({ height: 40, spacing: 8, ...LEFT }, acts[0] ? main(acts[0][0], acts[0][1], {}, { font: 13, height: 36, padding: { horizontal: 14 }, margin: { leading: -4 } }) : null, Spacer({ minLength: 0 }), nav(ctx, v)));
  const corner = f === "medium" ? nav(ctx, v) : v === "mail" ? refresh : null;
  return VStack({ spacing: 0, ...FULL },
    HStack({ height: 32, spacing: 8, ...LEFT }, t(title(ctx, v, true), 17, "bold", { minScale: 0.8, ...LEFT }), corner),
    Spacer({ minLength: 0 }),
    HStack({ spacing: 10, ...LEFT }, Icon(icon, { font: 28, style: "duotone", color: ink, fill: accent }), t(big, 20, "semibold", { lineLimit: 2, ...LEFT })),
    acts.length ? HStack({ spacing: 8, margin: { horizontal: -4, top: 8 }, ...LEFT }, main(acts[0][0], acts[0][1], {}, { icon: acts[0][2], height: 40, maxWidth: "infinity" }),
      acts[1] ? quiet(acts[1][0], acts[1][1], {}, { height: 40 }) : null) : null,
    Spacer({ minLength: 0 })); };
const rowsOf = (ctx, v, rh, sz) => v === "tasks" ? tasksOf(ctx.state).map(x => taskRow(ctx, x, rh, sz)) : v === "mail" ? ctx.state.mails.map(m => mailRow(ctx, m, rh, sz)) : upcoming(ctx).map(c => dateRow(ctx, c, rh, sz));

const smallRow = (ctx, v, item, rh) => { const s = ctx.state;
  if (v === "tasks") { const on = !!(s.done || {})[item.id];
    return VStack({ align: "leading", spacing: 0, height: rh, ...LEFT }, t(item.name, 13, "semibold", { color: on ? muted : ink, lineLimit: 2, textAlign: "leading", ...LEFT }), Spacer({ minLength: 0 }),
      HStack({ ...LEFT, height: 40 }, Toggle({ isOn: on, action: "tick", args: { id: item.id }, style: "check", tint: accent, height: 32 }, t("Done", 13, "semibold")), Spacer({ minLength: 4 }), nav(ctx, v))); }
  if (v === "mail") { const body = VStack({ align: "leading", spacing: 4, ...LEFT }, t(item.from, 13, "semibold", { privacy: true, ...LEFT }), second(item.subject, 13, { privacy: true, lineLimit: 2, textAlign: "leading", ...LEFT }));
    return VStack({ align: "leading", spacing: 0, height: rh, ...LEFT }, item.url ? Link(item.url, body) : body, Spacer({ minLength: 0 }), HStack({ ...LEFT, height: 40 }, Spacer(), nav(ctx, v))); }
  return VStack({ align: "leading", spacing: 0, height: rh, ...LEFT }, t(item.name, 13, "semibold", { lineLimit: 2, textAlign: "leading", ...LEFT }), Spacer({ minLength: 0 }),
    HStack({ ...LEFT, height: 40 }, second(sayIn(item.n), 13, LEFT), nav(ctx, v))); };

const tile = (ctx, k, icon, value, label, sel) => Button({ action: "show", args: { view: k } },
  VStack({ align: "leading", spacing: 2, padding: { horizontal: 10, vertical: 8 }, height: 60, ...LEFT, background: sel ? accent : well, cornerRadius: 14 },
    HStack({ spacing: 6 }, Icon(icon, { font: 17, weight: "bold", color: sel ? ON : accent, label: sel ? "Selected" : "Not selected" }), t(value, 20, "bold", { color: sel ? ON : ink, contentTransition: "numericText" })),
    t(label, 13, sel ? "semibold" : "regular", { color: sel ? ON : gray })));

// Blocks of extraLarge and the iPad's wide size: all 3 sections at once.
const dateCard = (ctx, c, sz) => c ? HStack({ spacing: 10, align: "top", height: sz > 13 ? 62 : 56, maxWidth: "infinity", frameAlign: "topLeading" }, leaf(ctx, c.day, 40, 44),
  VStack({ align: "leading", spacing: 4, ...LEFT }, t(c.name, sz, "semibold", { lineLimit: 2, textAlign: "leading", ...LEFT }), second(sayIn(c.n), sz, LEFT))) : Spacer({ minLength: 0 });
// n: how many dates. With a head (the iPad's wide size) it names the section; else the leaves do.
const datesBlock = (ctx, n, head) => { const list = upcoming(ctx).slice(0, n), rows = [], sz = 13;
  for (let i = 0; i < list.length; i += 2) rows.push(HStack({ spacing: 12, align: "top", ...LEFT }, dateCard(ctx, list[i], sz), dateCard(ctx, list[i + 1], sz)));
  return VStack({ align: "leading", spacing: 8, ...LEFT }, head ? t(title(ctx, "dates"), 15, "semibold", { height: 24, ...LEFT }) : null,
    list.length ? VStack({ spacing: 12, ...LEFT }, rows)
      : HStack({ spacing: 10, height: 56, ...LEFT }, Icon("calendar", { font: 28, style: "duotone", color: ink, fill: accent }), t("No dates yet", 17, "bold"))); };
const tasksBlock = ctx => { const s = ctx.state, list = tasksOf(s).slice(0, 6), any = list.some(x => (s.done || {})[x.id]), rows = [];
  const cell = x => { const on = !!(s.done || {})[x.id];
    return Button({ action: "tick", args: { id: x.id, value: !on } }, HStack({ spacing: 8, height: 36, ...LEFT },
      Icon(on ? "check-circle" : "circle", { font: 20, style: on ? "fill" : undefined, color: on ? accent : gray, label: on ? "Done" : "Not done" }),
      t(x.name, 13, on ? "regular" : "semibold", { color: on ? muted : ink, lineLimit: 2, textAlign: "leading", ...LEFT }))); };
  for (let i = 0; i < list.length; i += 2) rows.push(GridRow(cell(list[i]), list[i + 1] ? cell(list[i + 1]) : Spacer()));
  return VStack({ align: "leading", spacing: 8, ...LEFT },
    HStack({ height: 32, spacing: 8, ...LEFT }, t(title(ctx, "tasks"), 17, "semibold", LEFT),
      quiet("Reset", "reset", {}, { font: 13, width: 64, padding: 0, hidden: !any }), clear(ctx, "tasks")),
    list.length ? VStack({ height: 108, maxWidth: "infinity", frameAlign: "topLeading" }, Grid({ hSpacing: 12, vSpacing: 0 }, rows))
      : HStack({ spacing: 10, height: 108, ...LEFT }, Icon("list-checks", { font: 28, style: "duotone", color: ink, fill: accent }), t(s.undoTasks ? "Tasks cleared" : "No tasks", 17, "bold", LEFT),
        s.undoTasks ? quiet("Undo", "undoTasks", {}, { icon: "arrow-bend-up-left", font: 13 }) : null)); };
const mailBlock = (ctx, n) => { const e = empty(ctx, "mail");
  if (e) return VStack({ height: ctx.mailH, maxWidth: "infinity" }, blank(ctx, "mail", e));
  const rh = Math.floor((ctx.mailH - 34) / n);
  return ZStack({ align: "topTrailing", height: ctx.mailH, maxWidth: "infinity" }, List({ id: "mail", spacing: 0 }, Header({ height: 32, padding: { trailing: 104 } }, t(title(ctx, "mail", true), 17, "semibold", { minScale: 0.8, ...LEFT })), rowsOf(ctx, "mail", rh, rh >= 66 ? 15 : 13)),
    HStack({ spacing: 8 }, clear(ctx, "mail"), refresh)); };

widget = {
  layout: 2,
  initialState: { done: {}, view: {}, mails: [], more: false, at: 0, gone: [], hidden: [], undoTasks: null, undoMail: null },
  refreshMinutes: EVERY,
  leftOut: { small: ["refresh", "show", "clearTasks", "clearMail", "undoMail"], medium: ["refresh", "show"], large: ["next", "show"], extraLarge: ["next", "show"] },
  async load(ctx) {
    const s = ctx.state, hidden = s.hidden || [];
    const r = mailsOf(await connector.call("search_threads", { query: QUERY, pageSize: Math.min(50, MAX + hidden.length), view: "THREAD_VIEW_SUMMARY" }), hidden);
    s.mails = r.list; s.more = r.more; s.at = ctx.now;
  },
  timeline(ctx) { return midnights(ctx.now); },
  relevantNow(ctx) { const c = upcoming(ctx)[0]; return !!c && c.n === 0; },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    async tick(ctx, a) { if (!tasksOf(ctx.state).some(x => x.id === a.id)) return; ctx.state.done = { ...(ctx.state.done || {}), [a.id]: !!a.value }; },
    async reset(ctx) { ctx.state.done = {}; },
    async clearTasks(ctx) { const s = ctx.state, ids = tasksOf(s).map(x => x.id); if (!ids.length) return;
      s.gone = [...(s.gone || []), ...ids]; s.undoTasks = ids; },
    async undoTasks(ctx) { const s = ctx.state, ids = s.undoTasks || []; s.gone = (s.gone || []).filter(id => !ids.includes(id)); s.undoTasks = null; },
    async clearMail(ctx) { const s = ctx.state, ids = s.mails.map(m => m.id); if (!ids.length) return;
      s.hidden = [...ids, ...(s.hidden || [])].slice(0, 60); s.undoMail = ids; s.mails = []; s.more = false; },
    async undoMail(ctx) { const s = ctx.state, ids = s.undoMail || []; s.hidden = (s.hidden || []).filter(id => !ids.includes(id)); s.undoMail = null;
      await widget.load(ctx).catch(() => {}); },
    async next(ctx) { ctx.state.view = { ...(ctx.state.view || {}), [ctx.family]: nextOf(viewOf(ctx)) }; },
    async show(ctx, a) { if (SECTIONS.includes(a.view)) ctx.state.view = { ...(ctx.state.view || {}), [ctx.family]: a.view }; },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, H = ctx.height, s = ctx.state, v = viewOf(ctx);
    if (f === "extraLarge") { ctx.mailH = H - 40 - 56 - 148 - 24;
      return VStack({ ...base, spacing: 12 }, datesBlock(ctx, 2, false), tasksBlock(ctx), mailBlock(ctx, 5)); }
    if (f === "extraWide") { ctx.mailH = H - 40;
      return HStack({ ...base, spacing: 32, align: "top" }, VStack({ spacing: 12, maxWidth: "infinity", maxHeight: "infinity", frameAlign: "top" }, datesBlock(ctx, 4, true), tasksBlock(ctx)), VStack({ ...FULL }, mailBlock(ctx, 5))); }
    const e = empty(ctx, v), lead = v === "tasks" ? 28 : 0;
    if (f === "large") { const rh = Math.floor((H - 40 - 60 - 12 - 32) / 4);
      const tiles = HStack({ spacing: 8, ...LEFT }, tile(ctx, "tasks", "list-checks", tasksLeft(s), "To do", v === "tasks"), tile(ctx, "mail", "envelope", mailCount(s), "Work mail", v === "mail"), tile(ctx, "dates", "calendar", upcoming(ctx).length, "Dates", v === "dates"));
      const corner = v === "mail" ? HStack({ spacing: 8 }, clear(ctx, v), refresh) : v === "tasks" ? clear(ctx, v) : null;
      return VStack({ ...base, spacing: 12 }, tiles, e ? blank(ctx, v, e) : ZStack({ align: "topTrailing" },
        List({ id: v, spacing: 0 }, Header({ height: 32, padding: { leading: lead, trailing: v === "mail" ? 104 : v === "tasks" ? 72 : 0 } }, t(title(ctx, v, true), 17, "semibold", { minScale: 0.8, ...LEFT })), rowsOf(ctx, v, rh, 15)), corner)); }
    const pad = { ...base, padding: { top: 0, leading: 4, trailing: 4, bottom: 4 } };
    if (e) return VStack(pad, blank(ctx, v, e));
    if (f === "small") { const rh = H - 68, items = v === "tasks" ? tasksOf(s) : v === "mail" ? s.mails : upcoming(ctx);
      return VStack(pad, List({ id: v, spacing: 0 }, Header({ height: 32 }, t(title(ctx, v, true), 17, "bold", { minScale: 0.8, ...LEFT })), items.map(x => smallRow(ctx, v, x, rh)))); }
    const rh = Math.floor((H - 68) / 2);
    // Medium: the rows in a column, and a narrow column of buttons at the right: next section on top, Clear at the bottom.
    return HStack({ ...pad, spacing: 8, align: "top" }, List({ id: v, spacing: 0 }, Header({ height: 32, padding: { leading: lead } }, t(title(ctx, v, true), 17, "bold", { minScale: 0.8, ...LEFT })), rowsOf(ctx, v, rh, 13)),
      VStack({ width: 64, maxHeight: "infinity", align: "trailing" }, nav(ctx, v), Spacer({ minLength: 0 }), clear(ctx, v)));
  },
  lockScreen: {
    circular: ctx => Gauge({ value: tasksOf(ctx.state).length - tasksLeft(ctx.state), min: 0, max: Math.max(tasksOf(ctx.state).length, 1), valueLabel: String(tasksLeft(ctx.state)), label: "Tasks", style: "circularCapacity" }),
    rectangular: ctx => { const c = upcoming(ctx)[0];
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("My day", { font: 15, weight: "semibold" }),
        Text(count(tasksLeft(ctx.state), "task") + " · " + mailCount(ctx.state) + " mail", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(c ? c.name + " " + sayIn(c.n) : "No dates ahead", { font: 15, lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const c = upcoming(ctx)[0]; return Text(count(tasksLeft(ctx.state), "task") + (c ? " · next " + sayIn(c.n) : " left")); },
  },
};

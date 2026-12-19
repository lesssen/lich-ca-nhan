"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Cloud, Check, Plus, X, ListTodo, KeyRound, Download, Upload, Trash2, Copy, AlertCircle, RefreshCw, CalendarCheck, ArrowRight } from "lucide-react";

type EventItem = { id: string; title: string; date: string; time: string; details: string };
type View = "week" | "month";
const STORAGE = "personal-calendar-key-v1";
const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const pad = (n: number) => String(n).padStart(2, "0");
function iso(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function parse(s: string) { const [y,m,d] = s.split("-").map(Number); return new Date(y,m-1,d,12); }
function addDays(s: string, n: number) { const d = parse(s); d.setDate(d.getDate()+n); return iso(d); }
function weekStart(s: string) { return addDays(s, -((parse(s).getDay()+6)%7)); }
function monthStart(s: string) { return s.slice(0,7)+"-01"; }
function addMonths(s: string, n: number) { const d = parse(monthStart(s)); d.setMonth(d.getMonth()+n); return iso(d); }
function shortDate(s: string) { const d = parse(s); return `${pad(d.getDate())}/${pad(d.getMonth()+1)}`; }
function longDate(s: string) { return new Intl.DateTimeFormat("vi-VN", {weekday:"long", day:"numeric", month:"long", year:"numeric"}).format(parse(s)); }
function randomKey() { return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,"0")).join(""); }
function order(a: EventItem, b: EventItem) { return (a.date+a.time).localeCompare(b.date+b.time) || a.title.localeCompare(b.title,"vi"); }
function newEvent(date: string): EventItem { return { id: crypto.randomUUID(), title: "", date, time: "", details: "" }; }
function validBackup(e: unknown): e is EventItem {
  if (!e || typeof e !== "object") return false;
  const x = e as EventItem;
  return typeof x.title === "string" && !!x.title.trim() && x.title.length <= 160 &&
    typeof x.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.date) &&
    !Number.isNaN(parse(x.date).getTime()) && iso(parse(x.date)) === x.date &&
    typeof x.time === "string" && (x.time === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time)) &&
    typeof x.details === "string" && x.details.length <= 5000;
}

export default function CalendarPage() {
  const [today, setToday] = useState("");
  const [anchor, setAnchor] = useState("");
  const [view, setView] = useState<View>("week");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [key, setKey] = useState("");
  const [status, setStatus] = useState<"loading"|"saved"|"error">("loading");
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [settings, setSettings] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [showAll, setShowAll] = useState(false);
  const mutation = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const keyRef = useRef("");
  const requestSeq = useRef(0);

  useEffect(() => {
    const updateDay = () => { const d = iso(new Date()); setToday(d); setAnchor(a => a || d); };
    updateDay();
    let k = "";
    try { k = localStorage.getItem(STORAGE) || ""; } catch {}
    if (!/^[a-f0-9]{64}$/.test(k)) { k = randomKey(); try { localStorage.setItem(STORAGE,k); } catch {} }
    keyRef.current = k;
    setKey(k);
    const timer = window.setInterval(updateDay, 60000);
    return () => window.clearInterval(timer);
  }, []);

  const api = useCallback(async (k: string, method = "GET", item?: EventItem | string) => {
    const url = method === "DELETE" ? "/api/calendar?id="+encodeURIComponent(item as string) : "/api/calendar";
    const res = await fetch(url, { method, cache:"no-store", headers: { Authorization: "Bearer "+k, ...(method === "PUT" ? {"Content-Type":"application/json"} : {}) }, ...(method === "PUT" ? {body:JSON.stringify(item)} : {}) });
    if (!res.ok) throw new Error("Không thể kết nối hoặc lưu lịch. Vui lòng thử lại.");
    return await res.json() as { events: EventItem[] };
  }, []);

  const refresh = useCallback(async (k: string) => {
    if (!k || mutation.current) return;
    const seq = ++requestSeq.current;
    try {
      const data = await api(k);
      if (seq !== requestSeq.current || keyRef.current !== k || mutation.current) return;
      setEvents((data.events as EventItem[]).sort(order)); setStatus("saved");
    } catch {
      if (seq === requestSeq.current && keyRef.current === k) setStatus("error");
    }
  }, [api]);

  useEffect(() => {
    if (!key) return;
    void refresh(key);
    const focus = () => { if (document.visibilityState === "visible") void refresh(key); };
    const timer = window.setInterval(focus, 60000);
    window.addEventListener("focus",focus);
    document.addEventListener("visibilitychange",focus);
    return () => { clearInterval(timer); window.removeEventListener("focus",focus); document.removeEventListener("visibilitychange",focus); };
  }, [key, refresh]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!editing && !settings) return;
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape" && !mutation.current) { setEditing(null); setSettings(false); setConfirmDelete(false); } };
    window.addEventListener("keydown",escape);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown",escape); document.body.style.overflow = previous; };
  }, [editing?.id, settings]);

  async function mutate(method: "PUT"|"DELETE", item: EventItem | string) {
    if (!key || mutation.current) return;
    mutation.current = true; ++requestSeq.current; setBusy(true);
    try {
      await api(key, method, item);
      setEvents(old => method === "PUT" ? [...old.filter(x => x.id !== (item as EventItem).id), item as EventItem].sort(order) : old.filter(x => x.id !== item));
      setStatus("saved"); setEditing(null); setConfirmDelete(false);
      setNotice(method === "PUT" ? "Đã lưu sự kiện." : "Đã xóa sự kiện.");
    } catch (e) { setNotice((e as Error).message); setStatus("error"); }
    finally { mutation.current = false; setBusy(false); }
  }
  function openNew(date: string) { if (date) { setConfirmDelete(false); setEditing(newEvent(date)); } }
  function openEvent(e: EventItem) { setConfirmDelete(false); setEditing({...e}); }
  function navigate(n: number) { setAnchor(a => view === "week" ? addDays(a,n*7) : addMonths(a,n)); }
  function switchView(v: View) { setView(v); }
  function connect() {
    const k = keyInput.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(k)) { setNotice("Mã lịch phải gồm 64 ký tự hợp lệ."); return; }
    try { localStorage.setItem(STORAGE,k); } catch { setNotice("Trình duyệt không cho phép lưu mã."); return; }
    ++requestSeq.current; keyRef.current = k; setKey(k); setEvents([]); setStatus("loading"); setSettings(false); setKeyInput(""); setNotice("Đã kết nối mã lịch.");
    if (k === key) void refresh(k);
  }
  async function copyKey() {
    try { await navigator.clipboard.writeText(key); setNotice("Đã sao chép mã lịch."); }
    catch { setNotice("Hãy chọn và sao chép mã trong ô bên dưới."); }
  }
  function exportBackup() {
    const blob = new Blob([JSON.stringify({version:1,events},null,2)], {type:"application/json"});
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href=url; a.download="lich-ca-nhan-"+today+".json"; a.click(); URL.revokeObjectURL(url);
    setNotice("Đã xuất bản sao lưu.");
  }
  async function importBackup(file: File) {
    try {
      if (file.size > 2000000) throw new Error();
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.events) || data.events.length > 500 || !data.events.every(validBackup)) throw new Error();
      if (mutation.current) return;
      mutation.current = true; ++requestSeq.current; setBusy(true);
      let count = 0;
      try {
        for (const e of data.events as EventItem[]) { await api(key,"PUT",{...e,id:crypto.randomUUID()}); count++; }
      } finally {
        mutation.current = false; setBusy(false); await refresh(key);
      }
      setNotice(`Đã nhập ${count} sự kiện.`);
    } catch { setNotice("Không thể nhập bản sao lưu. Hãy kiểm tra tệp JSON và kết nối."); }
    if (fileRef.current) fileRef.current.value = "";
  }

  const todayEvents = useMemo(() => events.filter(e => e.date === today), [events,today]);
  const upcoming = useMemo(() => events.filter(e => today && e.date > today && e.date <= addDays(today,7)), [events,today]);
  const days = useMemo(() => {
    if (!anchor) return [];
    const start = view === "week" ? weekStart(anchor) : weekStart(monthStart(anchor));
    const month = parse(anchor);
    const count = view === "week" ? 7 : Math.ceil((((parse(monthStart(anchor)).getDay()+6)%7) + new Date(month.getFullYear(),month.getMonth()+1,0).getDate())/7)*7;
    return Array.from({length:count},(_,i) => addDays(start,i));
  }, [anchor,view]);
  const period = !anchor ? "" : view === "month"
    ? `Tháng ${parse(anchor).getMonth()+1}, ${parse(anchor).getFullYear()}`
    : `${shortDate(days[0])} – ${shortDate(days[6])}/${parse(days[6]).getFullYear()}`;
  function eventsOn(d: string) { return events.filter(e => e.date === d); }

  return <div className="app">
    <header className="topbar">
      <div className="top-inner">
        <div className="brand"><span className="brand-icon"><CalendarDays size={23} strokeWidth={2.1}/></span><span>Lịch cá nhân</span></div>
        <button className="sync-button" onClick={() => {setKeyInput(""); setSettings(true);}} aria-label="Cài đặt và đồng bộ lịch">
          <Cloud size={18}/><span className="sync-label">Đồng bộ</span><span className={`status-dot ${status}`}/>
        </button>
      </div>
    </header>

    <main className="main">
      <div className="page-heading">
        <div><h1>Tổng quan</h1><p className="subtitle">{today ? longDate(today) : "Đang tải ngày hiện tại…"}</p></div>
        <button className="primary add-main" onClick={() => openNew(today)} disabled={!today || !key}><Plus size={20}/> <span>Thêm sự kiện</span></button>
      </div>
      {status === "error" && <div className="error-banner"><AlertCircle size={18}/> Không thể đồng bộ lịch. <button onClick={() => void refresh(key)}><RefreshCw size={15}/> Thử lại</button></div>}

      <section className="overview" aria-label="Sự kiện hôm nay và sắp tới">
        <div className="today-card">
          <div className="card-head"><span className="section-icon today-icon"><CalendarCheck size={20}/></span><h2>Hôm nay</h2><span className="today-pill">{today ? shortDate(today) : "…"}</span></div>
          {todayEvents.length ? <div className="today-list">{todayEvents.map(e => <button key={e.id} className="today-event" onClick={() => openEvent(e)}>
            <span className="event-time"><Clock3 size={15}/>{e.time || "Cả ngày"}</span>
            <strong>{e.title}</strong>{e.details && <span className="event-detail">{e.details}</span>}
          </button>)}</div> : <div className="empty-today"><span className="empty-check"><Check size={21}/></span><div><strong>Chưa có sự kiện hôm nay</strong><p>Thêm việc cần làm để dễ theo dõi.</p></div></div>}
          <button className="text-action" onClick={() => openNew(today)} disabled={!today}><Plus size={16}/> Thêm vào hôm nay</button>
        </div>
        <div className="upcoming-card">
          <div className="card-head"><span className="section-icon upcoming-icon"><ListTodo size={20}/></span><h2>Sắp tới</h2></div>
          <p className="card-caption">Trong 7 ngày tiếp theo</p>
          {upcoming.length ? <div className="upcoming-list">{(showAll ? upcoming : upcoming.slice(0,4)).map(e => <button className="upcoming-event" key={e.id} onClick={() => openEvent(e)}>
            <span className="date-chip">{shortDate(e.date)}</span><span className="upcoming-title">{e.title}<small>{e.time || "Cả ngày"}</small></span><ChevronRight size={16}/>
          </button>)}{upcoming.length > 4 && <button className="text-action" onClick={() => setShowAll(!showAll)}>{showAll ? "Thu gọn" : `Xem thêm (${upcoming.length-4})`} <ArrowRight size={15}/></button>}</div>
          : <div className="empty-upcoming"><CalendarDays size={19}/><span>Chưa có sự kiện sắp tới</span></div>}
        </div>
      </section>

      <section className="calendar-section">
        <div className="calendar-heading"><div className="calendar-title"><span className="section-icon calendar-icon"><CalendarDays size={20}/></span><h2>Lịch</h2></div>
          <div className="segmented" aria-label="Chế độ lịch">
            <button className={view === "week" ? "active" : ""} aria-pressed={view === "week"} onClick={() => switchView("week")}>Tuần</button>
            <button className={view === "month" ? "active" : ""} aria-pressed={view === "month"} onClick={() => switchView("month")}>Tháng</button>
          </div>
        </div>
        <div className="calendar-box">
          <div className="calendar-toolbar">
            <div className="period"><button className="icon-button" aria-label="Kỳ trước" onClick={() => navigate(-1)}><ChevronLeft size={19}/></button><strong>{period || "…"}</strong><button className="icon-button" aria-label="Kỳ sau" onClick={() => navigate(1)}><ChevronRight size={19}/></button></div>
            <button className="today-button" onClick={() => setAnchor(today)}>Hôm nay</button>
          </div>
          <div className={`calendar-grid ${view}`}>
            {weekdays.map(w => <div className="weekday" key={w}>{w}</div>)}
            {days.map(d => {
              const isToday = d === today;
              const outside = view === "month" && d.slice(0,7) !== anchor.slice(0,7);
              const list = eventsOn(d);
              return <div key={d} className={`day-cell ${isToday ? "is-today" : ""} ${outside ? "outside" : ""}`}>
                <div className="day-top"><button className="day-number" onClick={() => openNew(d)} aria-label={`Thêm sự kiện ngày ${shortDate(d)}`}>
                  <span className="mobile-weekday">{weekdays[(parse(d).getDay()+6)%7]}</span><span className="number-circle">{parse(d).getDate()}</span>{isToday && <span className="mobile-today">Hôm nay</span>}
                </button>{view === "week" && <button className="day-add" aria-label={`Thêm sự kiện ngày ${shortDate(d)}`} onClick={() => openNew(d)}><Plus size={15}/></button>}</div>
                <div className="cell-events">{list.map(e => <button key={e.id} className="cell-event" aria-label={e.title + (e.time ? ", " + e.time : "")} title={e.title} onClick={() => openEvent(e)}><span className="event-dot"/><span>{e.time && <small>{e.time} </small>}{e.title}</span></button>)}</div>
              </div>;
            })}
          </div>
        </div>
      </section>
      <footer><span><span className={`status-dot ${status}`}/> {status === "saved" ? "Đã đồng bộ" : status === "loading" ? "Đang đồng bộ" : "Chưa đồng bộ"}</span><span>Lịch cá nhân</span></footer>
    </main>

    {editing && <div className="overlay" onMouseDown={e => {if(e.target === e.currentTarget && !busy) setEditing(null);}}>
      <section role="dialog" aria-modal="true" aria-labelledby="edit-title" className="modal">
        <div className="modal-head"><h2 id="edit-title">{events.some(e => e.id === editing.id) ? "Chỉnh sửa sự kiện" : "Thêm sự kiện"}</h2><button className="icon-button" aria-label="Đóng" disabled={busy} onClick={() => setEditing(null)}><X size={20}/></button></div>
        <form onSubmit={e => {e.preventDefault(); if(editing.title.trim()) void mutate("PUT", {...editing,title:editing.title.trim()});}}>
          <label>Tên sự kiện<input autoFocus required maxLength={160} placeholder="Ví dụ: Họp nhóm" value={editing.title} onChange={e => setEditing({...editing,title:e.target.value})}/></label>
          <div className="form-row"><label>Ngày<input required type="date" value={editing.date} onChange={e => setEditing({...editing,date:e.target.value})}/></label>
          <label>Giờ <span className="optional">(tùy chọn)</span><input type="time" value={editing.time} onChange={e => setEditing({...editing,time:e.target.value})}/></label></div>
          <label>Chi tiết <span className="optional">(tùy chọn)</span><textarea rows={4} maxLength={5000} placeholder="Địa điểm, ghi chú…" value={editing.details} onChange={e => setEditing({...editing,details:e.target.value})}/></label>
          {confirmDelete && <div className="delete-confirm">Xóa sự kiện này? <button type="button" onClick={() => void mutate("DELETE",editing.id)} disabled={busy}>Xác nhận xóa</button><button type="button" onClick={() => setConfirmDelete(false)}>Hủy</button></div>}
          <div className="modal-actions">{events.some(e => e.id === editing.id) && <button type="button" className="delete-button" onClick={() => setConfirmDelete(true)} disabled={busy}><Trash2 size={16}/> Xóa</button>}
            <button type="button" className="secondary" onClick={() => setEditing(null)} disabled={busy}>Hủy</button>
            <button className="primary" disabled={busy || !key}><Check size={17}/> {busy ? "Đang lưu…" : "Lưu sự kiện"}</button>
          </div>
        </form>
      </section>
    </div>}

    {settings && <div className="overlay" onMouseDown={e => {if(e.target === e.currentTarget && !busy) setSettings(false);}}>
      <section role="dialog" aria-modal="true" aria-labelledby="settings-title" className="modal settings-modal">
        <div className="modal-head"><h2 id="settings-title">Đồng bộ lịch</h2><button className="icon-button" aria-label="Đóng" disabled={busy} onClick={() => setSettings(false)}><X size={20}/></button></div>
        <div className="settings-section"><h3><KeyRound size={18}/> Mã lịch của bạn</h3><p>Dùng mã này trên thiết bị khác để mở cùng một lịch. Ai có mã đều có thể xem và sửa lịch.</p>
          <div className="key-field"><input readOnly value={key} aria-label="Mã lịch của bạn" onFocus={e => e.target.select()}/><button className="icon-button" onClick={() => void copyKey()} aria-label="Sao chép mã"><Copy size={18}/></button></div>
        </div>
        <form className="settings-section" onSubmit={e => {e.preventDefault(); connect();}}><h3>Kết nối lịch khác</h3><p>Nhập mã từ thiết bị của bạn để chuyển sang lịch đó.</p><input placeholder="Dán mã lịch 64 ký tự" value={keyInput} onChange={e => setKeyInput(e.target.value)} autoComplete="off"/><button className="secondary connect" disabled={busy || !keyInput.trim()}>Kết nối</button></form>
        <div className="settings-section"><h3>Sao lưu dữ liệu</h3><p>Xuất tệp để giữ bản sao và nhập lại khi cần. Nhập sẽ thêm các sự kiện vào lịch hiện tại.</p>
          <div className="backup-actions"><button className="secondary" onClick={exportBackup} disabled={status !== "saved"}><Download size={16}/> Xuất JSON</button>
          <button className="secondary" onClick={() => fileRef.current?.click()} disabled={busy || !key}><Upload size={16}/> Nhập JSON</button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={e => {const f=e.target.files?.[0]; if(f) void importBackup(f);}}/></div>
        </div>
      </section>
    </div>}
    {notice && <div role="status" className="toast">{notice}</div>}
  </div>;
}

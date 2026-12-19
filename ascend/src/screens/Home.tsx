import { createPortal } from "react-dom";
import { onScroll as onViewScroll, scrollY as viewY } from '../lib/scroller'
import { useEffect, useRef, useState } from "react";
import {
  bookById,
  bookSeconds,
  books,
  categories,
  categoryById,
  formatMinutes,
  lessonIndex,
} from "../content";
import { usePlayer } from "../engine/player";
import { dayKey, greeting } from "../lib/dates";
import { completedIds, todaySeconds } from "../lib/insights";
import { streakOf } from "../lib/streak";
import { bookPercent, bookStatus } from "../lib/learn";
import { navigate } from "../lib/router";
import { useStore } from "../lib/store";
import { Cover, bookHue } from "../ui/Cover";
import {
  IconAward,
  IconBook,
  IconFlame,
  IconPlay,
  IconSearch,
} from "../ui/Icons";
import { Eq, Ring, SectionHead, startLesson } from "../ui/Kit";
import { Learned } from "../ui/Books";
import { TodayPeek, dayItems } from "./Today";
import { CATEGORY_PHOTO } from "../content/topics";
import { load } from "../engine/player";
import { nextProgramDay, todayChecks } from "../lib/daily";
import { openPlayer } from "../ui/uiState";
import { mastery, rank, readToday, readWhenNow, tasksFor } from "../lib/mastery";
import { voiceLine } from "../lib/voice";
import { momentNow } from "../lib/spark";

const fmtListen = (sec: number) => {
  const m = Math.floor(sec / 60);
  return m < 60
    ? { v: String(m), u: "דק׳" }
    : {
        v: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`,
        u: "שע׳",
      };
};

/** Center-focused shelf: the book nearest the middle grows, its neighbours recede. */
function Showcase({ ids }: { ids: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const mid = el.getBoundingClientRect().left + el.clientWidth / 2;
      let best = 0;
      let bestD = Infinity;
      Array.from(el.children).forEach((child, i) => {
        const b = (child as HTMLElement).getBoundingClientRect();
        const d = Math.max(
          -1.6,
          Math.min(1.6, (b.left + b.width / 2 - mid) / b.width),
        );
        (child as HTMLElement).style.setProperty("--d", String(d));
        (child as HTMLElement).style.setProperty("--a", String(Math.abs(d)));
        if (Math.abs(d) < bestD) {
          bestD = Math.abs(d);
          best = i;
        }
      });
      setActive(best);
    };
    const onScroll = () => (raf ||= requestAnimationFrame(update));
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  const book = bookById[ids[active]];
  return (
    <section className="showcase" aria-label="ספרים נבחרים">
      <div
        className="showcase__glow"
        style={{ ["--hue" as string]: bookHue(book) }}
        aria-hidden="true"
      />
      <div className="showcase__track" ref={ref}>
        {ids.map((id, i) => (
          <button
            key={id}
            className={`showcase__item ${i === active ? "is-active" : ""}`}
            onClick={(e) =>
              i === active
                ? navigate(`/book/${id}`)
                : (e.currentTarget as HTMLElement).scrollIntoView({
                    behavior: "smooth",
                    inline: "center",
                    block: "nearest",
                  })
            }
            aria-label={bookById[id].title}
          >
            <Cover book={bookById[id]} size="lg" />
          </button>
        ))}
      </div>
      <div className="showcase__info" key={book.id}>
        <p className="showcase__area">{categoryById[book.category].short}</p>
        <h3 className="showcase__title">{book.title}</h3>
        <p className="showcase__author">{book.author}</p>
        <p className="showcase__tag">{book.tagline}</p>
        <div className="showcase__actions">
          <button
            className="btn btn--primary"
            onClick={() => startLesson(book.lessons[0].id)}
          >
            <IconPlay size={14} /> האזן עכשיו
          </button>
          <span className="showcase__len">
            {formatMinutes(bookSeconds(book))}
            <span className="sep" aria-hidden="true" />
            {book.lessons.length} פרקים
          </span>
        </div>
      </div>
    </section>
  );
}

/** Scroll-linked depth: the photograph moves slower than the page, darkens, and a glass bar takes over. */
function useHeroScroll() {
  const hero = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let raf = 0;
    const still = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = hero.current;
        if (!el) return;
        const y = viewY();
        const h = el.offsetHeight;
        if (!still) el.style.setProperty("--sy", String(Math.min(y, h)));
        setStuck(y > Math.min(160, h - 120));
      });
    };
    on();
    const off = onViewScroll(on);
    return () => (
      off(),
      cancelAnimationFrame(raf)
    );
  }, []);
  return { hero, stuck };
}

export function Home() {
  const { hero, stuck } = useHeroScroll();
  const s = useStore((x) => x);
  const p = usePlayer();
  const st = streakOf(s);
  const today = Math.round(todaySeconds(s) / 60);

  // Books in progress, most recent first
  const recent = (b: (typeof books)[number]) =>
    Math.max(
      0,
      s.reading?.[b.id]?.last ?? 0,
      ...b.lessons.map((l) => s.progress[l.id]?.last ?? 0),
    );
  const active = books
    .filter((b) => bookStatus(s, b) === "active")
    .sort((a, b) => recent(b) - recent(a))
    .slice(0, 8);
  const nextOf = (b: (typeof books)[number]) =>
    b.lessons.find((l) => !s.progress[l.id]?.done && !s.readDone?.[l.id]) ??
    b.lessons[0];

  // The one most valuable thing right now: continue the book you are in, else today's practice, else begin.
  const checks = todayChecks(s);
  const dayDone =
    Number(checks.practice) + Number(checks.chapter) + Number(checks.idea);
  const prog = nextProgramDay(s);
  const next = active[0]
    ? (() => {
        const l = nextOf(active[0]);
        // How close the finish is (the goal-gradient effect: effort grows as the end comes into view, Kivetz et al., 2006).
        const left = active[0].lessons.filter((x) => !s.progress[x.id]?.done && !s.readDone?.[x.id]).length;
        return {
          kicker: st.comeback ? "חוזרים בצעד קטן" : "להמשיך מאיפה שעצרת",
          title: `${active[0].title} · פרק ${active[0].lessons.indexOf(l) + 1}`,
          go: () => startLesson(l.id),
          left,
          pct: bookPercent(s, active[0]),
        };
      })()
    : !checks.practice
      ? {
          kicker: "התרגול של היום",
          title: prog.day.title,
          go: () => (
            load(`calm:${prog.day.id}`, { autoplay: true, from: 0 }),
            openPlayer()
          ),
        }
      : {
          kicker: "הספר הראשון שלך",
          title: `${books[0].title} · פרק 1`,
          go: () => startLesson(books[0].lessons[0].id),
        };

  // The one task that matters most today, from the user's own list. A precise line from real data, never a slogan.
  const top = tasksFor(s)
    .filter((t) => !t.done)
    .sort((a, b) => rank(b) - rank(a))[0];
  const openTasks = tasksFor(s).filter((t) => !t.done).length;
  // A clean slate is a real motivator (the fresh-start effect: Dai, Milkman & Riis, 2014): the first day of the
  // week and of the month say so. After a gap, a welcome back, never a count of what was lost.
  const now = new Date();
  const fresh = !st.todayDone && (now.getDate() === 1 ? "חודש חדש. דף נקי." : now.getDay() === 0 ? "שבוע חדש. דף נקי. מה שהיה בשבוע שעבר נשאר שם." : "");
  const heroLine = st.comeback
    ? "חזרת, וזה מה שחשוב. צעד אחד קטן היום, והרצף מתחיל מחדש."
    : top
    ? openTasks > 1
      ? `${openTasks} דברים פתוחים היום. מתחילים בחשוב מכולם.`
      : "נשאר דבר אחד היום. סגור אותו."
    : dayDone === 3
      ? "שלושת הדברים של היום מאחוריך. זה מי שאתה."
      : fresh || voiceLine();

  // The whole library, interleaved across areas and rotated daily
  const dayN = Math.floor(Date.now() / 86400000);
  const mixed: string[] = [];
  const byArea = categories.map((c) =>
    books.filter((b) => b.category === c.id),
  );
  for (let i = 0; mixed.length < books.length; i++)
    byArea.forEach((l) => l[i] && mixed.push(l[i].id));
  const rot = dayN % mixed.length;
  const featured = [...mixed.slice(rot), ...mixed.slice(0, rot)].slice(0, 12);

  const items = dayItems(s);
  const dayPct = items.length ? Math.round((items.filter((x) => x.done).length / items.length) * 100) : 0;

  const featureImg = active[0] ? (CATEGORY_PHOTO[active[0].category]?.img ?? "library") : !checks.practice ? "calm" : "library";

  return (
    <div className="screen home4 home5">
      <section className="ed-cover" data-moment={momentNow()}>
      <img className="ed-cover__img" src={`photos/${featureImg}.webp`} alt="" decoding="async" fetchPriority="high" />
      <span className="ed-cover__shade" aria-hidden="true" />
      <header className="ed-head" ref={hero}>
        {createPortal(
          <div className={`homebar ${stuck ? "is-on" : ""}`}>
            <span className="homebar__slot" aria-hidden="true" />
            <span className="wordmark wordmark--he">המסע שלי</span>
            <button
              className="icon-btn icon-btn--glass"
              onClick={() => navigate("/explore")}
              aria-label="חיפוש בספרייה"
            >
              <IconSearch size={19} />
            </button>
          </div>,
          document.body,
        )}
        <p className="ed-date">
          {greeting()} · {new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="ed-title">{s.name ? `שלום ${s.name}` : "היום."}</h1>
        <p className="ed-quote">{heroLine}</p>
        <div className="hring">
          <Ring value={dayPct / 100} size={208} stroke={12} className="hring__ring">
            <span className="hring__in">
              <strong>{dayPct}%</strong>
              <small>מהיעד היומי</small>
            </span>
          </Ring>
        </div>
        <div className="hstats">
          <button className="hstat" onClick={() => navigate("/streak")}><IconFlame size={20} /><strong>{st.count}</strong><small>ימים ברצף</small></button>
          <button className="hstat" onClick={() => navigate("/progress")}><IconBook size={20} /><strong>{completedIds(s).length}</strong><small>פרקים</small></button>
          <button className="hstat" onClick={() => navigate("/progress")}><IconAward size={20} /><strong>{Object.keys(s.achievements).length}</strong><small>הישגים</small></button>
        </div>
      </header>

      <button className="ed-feature" onClick={next.go}>
        <span className="ed-feature__glass">
          <img src={active[0] ? `covers/${active[0].id}.jpg` : `photos/${featureImg}.webp`} alt="" decoding="async" />
          <span className="ed-feature__t">
            <small>{next.kicker}</small>
            <strong>{next.title}</strong>
            {"left" in next && next.left > 0 && (
              <span className="ed-feature__goal">
                <em>{next.left === 1 ? "הפרק האחרון בספר" : `עוד ${next.left} פרקים לסוף הספר`}</em>
                <i aria-hidden="true"><b style={{ width: `${next.pct}%` }} /></i>
              </span>
            )}
          </span>
          <span className="ed-feature__play" aria-hidden="true">
            {p.status === "playing" ? <Eq /> : <IconPlay size={15} />}
          </span>
        </span>
      </button>
      </section>

      <TodayPeek />

      {active.length > 0 && (
        <section className="block">
          <SectionHead title="ממשיכים ללמוד" sub="הספרים שאתה באמצע" />
          <div className="cn4row" role="list">
            {active.map((b) => {
              const l = nextOf(b);
              const playing =
                p.track?.bookId === b.id && p.status === "playing";
              return (
                <div key={b.id} role="listitem" className="cn4">
                  <button
                    className="cn4__cover"
                    onClick={() => navigate(`/book/${b.id}`)}
                  >
                    <Cover book={b} size="md" />
                  </button>
                  <span className="cn4__title">{b.title}</span>
                  <Learned value={bookPercent(s, b)} compact />
                  <button className="cn4__go" onClick={() => startLesson(l.id)}>
                    {playing ? <Eq /> : <IconPlay size={11} />} פרק{" "}
                    {b.lessons.indexOf(l) + 1}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="block">
        <SectionHead
          title="מה ללמוד היום"
          sub={`בכל יום מדף אחר מתוך ${books.length} ספרים`}
          action="לכל הספרייה"
          onAction={() => navigate("/explore")}
        />
        <Showcase ids={featured} />
      </section>

    </div>
  );
}

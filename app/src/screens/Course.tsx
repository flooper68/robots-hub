import { Fragment, useEffect, useRef } from "react";
import { MechanismPicture } from "../components/MechanismList";
import { RobotThumb } from "../components/PlanList";
import { Split } from "../components/Split";
import { Dot, Icon, StatusIcon } from "../components/ui";
import { COURSE, LESSONS, lessonOf, type CourseLesson } from "../library/course";
import { CAT_COLOR, mechanismById } from "../library/mechanisms";
import { PROJECTS } from "../projects";
import { buildSteps } from "../progress";
import { useStore } from "../state";
import { Empty } from "./common";

const known = <T,>(x: T | undefined): x is T => x !== undefined;
const mechanismsIn = (l: CourseLesson) => l.mechanisms.map(mechanismById).filter(known);
const robotsIn = (l: CourseLesson) => l.robots.map(id => PROJECTS.find(p => p.id === id)).filter(known);
const noOf = (id: string) => { for (const [u, unit] of COURSE.entries()) { const k = unit.lessons.findIndex(l => l.id === id); if (k >= 0) return `${u + 1}.${k + 1}`; } return ""; };
const useDone = () => useStore<Record<string, boolean>>("course:done", {});
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Which lesson a mechanism or robot belongs to, as a link to it. */
export function LessonChip({ kind, id }: { kind: "mechanisms" | "robots"; id: string }) {
  const at = lessonOf(kind, id);
  return at ? <a className="chip lg courselink" href={`#/course/${at.lesson.id}`}><Icon name="course" size={12} />Lesson {at.no} · {at.lesson.title}</a> : null;
}

/** The course: units and lessons on the left, one lesson on the right. */
export function Course({ id }: { id?: string }) {
  const [done, setDone] = useDone();
  const at = id ? LESSONS.findIndex(l => l.id === id) : -1, lesson = LESSONS[at];
  const count = LESSONS.filter(l => done[l.id]).length;
  const next = LESSONS.find(l => !done[l.id]) ;
  const list = useRef<HTMLElement>(null), detail = useRef<HTMLElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
    detail.current?.scrollTo(0, 0);
  }, [id]);
  return (
    <>
      <header className="header">
        {lesson
          ? <nav className="crumbs" aria-label="Breadcrumb"><a href="#/course" className="muted">Course</a><span className="sep">/</span><span style={{ fontWeight: 500 }}>Lesson {noOf(lesson.id)}</span></nav>
          : <span className="title">Course</span>}
        <span className="sub">{COURSE.length} units, {LESSONS.length} lessons. Each idea only needs the ones before it.</span>
        <div className="right">
          {count > 0 && <span className="muted" style={{ fontSize: 12 }}>{count} of {LESSONS.length} done</span>}
          {!lesson && next && <a className="btn primary" href={`#/course/${next.id}`}>{count ? "Continue" : "Start"} with {noOf(next.id)} <Icon name="arrow" size={13} width={2} /></a>}
        </div>
      </header>
      <div className={"content course" + (id ? " one" : "")}>
        <Split id="course" side="start" initial={330} min={240} max={480}>
          <nav className="pane" aria-label="Lessons" ref={list}>
            {COURSE.map((u, k) => (
              <Fragment key={u.id}>
                <div className="grouphead"><span className="n">{k + 1}</span>{u.title}</div>
                {u.lessons.map(l => (
                  <a key={l.id} className="lessonrow" href={`#/course/${l.id}`} aria-current={l.id === id ? "page" : undefined}>
                    <span className="mono muted">{noOf(l.id)}</span><span>{l.title}</span>{done[l.id] && <StatusIcon s="done" />}
                  </a>
                ))}
              </Fragment>
            ))}
          </nav>
          <section className="pane" ref={detail} aria-live="polite">
            {lesson ? <Lesson lesson={lesson} at={at} done={!!done[lesson.id]} onDone={v => setDone(d => ({ ...d, [lesson.id]: v }))} />
              : id ? <Empty title="There is no such lesson"><a className="linkbtn" href="#/course">All units</a></Empty> : <Units />}
          </section>
        </Split>
      </div>
    </>
  );
}

function Units() {
  return (
    <div className="coursepage">
      <h1 className="h1p">From one pin to a robot arm</h1>
      <p className="lead">Each lesson has one idea. Most have mechanisms that show the idea by itself: turn them by hand, read the numbers, run a program, build them. Some have a robot that puts it to use.</p>
      <ol className="unitgrid">
        {COURSE.map((u, k) => (
          <li key={u.id}>
            <a className="unitcard" href={`#/course/${u.lessons[0].id}`}>
              <span className="mono muted">Unit {k + 1}</span>
              <b>{u.title}</b>
              <span className="l">{u.about}</span>
              <span className="muted">{([[u.lessons.length, "lesson"], [u.lessons.flatMap(mechanismsIn).length, "mechanism"], [u.lessons.flatMap(robotsIn).length, "robot"]] as const).filter(([n]) => n > 0).map(([n, what]) => plural(n, what)).join(" · ")}</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Lesson({ lesson, at, done, onDone }: { lesson: (typeof LESSONS)[number]; at: number; done: boolean; onDone: (v: boolean) => void }) {
  const mechanisms = mechanismsIn(lesson), robots = robotsIn(lesson), before = LESSONS[at - 1], after = LESSONS[at + 1];
  return (
    <div className="coursepage">
      <span className="muted" style={{ fontSize: 12 }}>Lesson {noOf(lesson.id)} · {lesson.unit.title}</span>
      <h1 className="h1p" style={{ fontSize: 26 }}>{lesson.title}</h1>
      <p className="lead">{lesson.goal}</p>
      <video key={lesson.id} className="lessonvideo" controls playsInline preload="none" width={1280} height={720} poster={`/videos/${lesson.id}.jpg`} aria-label={`Video: ${lesson.title}`} src={`/videos/${lesson.id}.mp4`} onError={e => { e.currentTarget.hidden = true; }}>
        <track kind="captions" srcLang="en" label="English" src={`/videos/${lesson.id}.vtt`} />
      </video>
      {mechanisms.length > 0 && (
        <section aria-label="Mechanisms in this lesson">
          <h2 className="h2">See how it works</h2>
          <div className="mechgrid">
            {mechanisms.map(m => (
              <a key={m.id} className="card" href={`#/mechanisms/${m.id}`}>
                <div className="img" style={{ height: 150 }}><MechanismPicture id={m.id} /></div>
                <div className="bd"><span className="n"><Dot color={CAT_COLOR[m.cat]} />{m.name}</span><span className="l">{m.oneLiner}</span></div>
              </a>
            ))}
          </div>
        </section>
      )}
      {robots.length > 0 && (
        <section aria-label="Robots in this lesson">
          <h2 className="h2">See it in a robot</h2>
          <div className="mechgrid">
            {robots.map(r => (
              <a key={r.id} className="card" href={`#/robot/${r.id}`}>
                <div className="img" style={{ height: 150 }}><RobotThumb robot={r} /></div>
                <div className="bd"><span className="n">{r.name}</span><span className="l">{r.blurb}</span><span className="m">{buildSteps(r).length} steps · {r.time}</span></div>
              </a>
            ))}
          </div>
        </section>
      )}
      <label className="donebox"><input type="checkbox" checked={done} onChange={e => onDone(e.target.checked)} />I've done this lesson</label>
      <nav className="lessonnav" aria-label="Next and previous lesson">
        {before ? <a className="btn" href={`#/course/${before.id}`}><Icon name="back" size={13} />{noOf(before.id)} {before.title}</a> : <span />}
        {after && <a className="btn primary" href={`#/course/${after.id}`}>{noOf(after.id)} {after.title}<Icon name="arrow" size={13} width={2} /></a>}
      </nav>
    </div>
  );
}

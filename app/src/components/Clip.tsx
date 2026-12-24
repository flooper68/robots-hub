/** The short silent clip of a robot (`robot-<id>`) or mechanism (`mech-<id>`), from src/film/clips.tsx. Nothing is downloaded but its picture until somebody presses play. */
export const Clip = ({ id, name }: { id: string; name: string }) => (
  <video key={id} className="lessonvideo" style={{ margin: 0 }} controls playsInline muted preload="none" width={960} height={540} poster={`/videos/${id}.jpg`} src={`/videos/${id}.mp4`} aria-label={`Short video without sound: ${name}`} onError={e => { e.currentTarget.hidden = true; }} />
);

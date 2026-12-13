import { BrushMark } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { Link } from "./router";
import { PROJECTS, SHOWCASE } from "./showcases";
import "./showcase.css";

type Project = (typeof PROJECTS)[number];
type Filter = "All" | Project["type"];

export function ShowcaseBar({ project }: { readonly project: Project }): JSX.Element {
  return (
    <div className="project-bar">
      <Link to={SHOWCASE.path}>← All showcases</Link>
      <details>
        <summary>Made with sumi</summary>
        <div>
          <strong>{project.name} · Demo</strong>
          <p>{project.effects.join(", ")}</p>
          <Link to="/effects">Explore effects →</Link>
        </div>
      </details>
    </div>
  );
}

function Preview({ project }: { readonly project: Project }): JSX.Element {
  return (
    <article className="project">
      <Link to={project.path} label={`Open ${project.name}`}>
        <div className="site-shot">
          <img width={1280} height={800} src={`/art${project.path}.webp`} alt="" />
        </div>
        <h2>{project.name}<span aria-hidden="true">↗</span></h2>
      </Link>
      <p>{project.line}</p>
      <small>{project.effects.join(" · ")}</small>
    </article>
  );
}

export function ShowcaseList(): JSX.Element {
  const [filter, setFilter] = useState<Filter>("All");
  const projects = PROJECTS.filter((project) => filter === "All" || project.type === filter);
  return (
    <main className="gallery wrap">
      <header>
        <h1 tabIndex={-1}><BrushMark>Showcase</BrushMark></h1>
        <div role="group" aria-label="Filter projects">
          {(["All", "Website", "App"] as const).map((item) => (
            <button key={item} type="button" aria-pressed={filter === item}
              onClick={(): void => { setFilter(item); }}>{item === "All" ? item : item + "s"}</button>
          ))}
        </div>
      </header>
      <div className="project-grid" aria-live="polite">
        {projects.map((project) => <Preview key={project.path} project={project} />)}
      </div>
    </main>
  );
}

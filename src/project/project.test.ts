import { describe, expect, it } from 'vitest';
import { placesAfterCover, type Project, projects } from '../data/projects.ts';
import { renderGallery } from './gallery.ts';
import { renderInfo } from './info.ts';

const [vanta, tannrieder] = projects;

describe('information', () => {
  it('has only the lines that the project has', () => {
    const labelsOf = (project: Project) =>
      [...renderInfo(project).matchAll(/<dt>([^<]+)</g)].map(([, label]) => label);

    expect(labelsOf(vanta)).toEqual(['Type:', 'Role:', 'Tech:']);
    expect(labelsOf(tannrieder)).toEqual(['Type:', 'Role:', 'Tech:', 'Languages:']);
  });

  it('says on a phone only about Vanta that it runs on desktop', () => {
    expect(renderInfo(vanta)).toContain('>Interactive version runs on desktop</p>');
    expect(renderInfo(tannrieder)).not.toContain('info__note');
  });

  it('opens the live website in a new tab', () => {
    for (const project of projects) {
      expect(renderInfo(project)).toContain(
        `href="${project.url}" target="_blank" rel="noopener"><span class="crisp">Visit site<`,
      );
    }
  });

  it('is escaped', () => {
    const html = renderInfo({ ...vanta, description: 'a <b> & "c"', url: 'https://a.b/?c=1&d=2' });

    expect(html).toContain('a &lt;b&gt; &amp; &quot;c&quot;');
    expect(html).toContain('href="https://a.b/?c=1&amp;d=2"');
  });
});

it('the gallery is the cover, the empty places and the link to the other project', () => {
  const html = renderGallery(vanta, tannrieder);

  expect(html.match(/<img /g)).toHaveLength(1);
  expect(html).toContain(`src="${vanta.cover.src}"`);
  expect(html.match(/<div class="gallery__place"><\/div>/g)).toHaveLength(placesAfterCover);
  expect(html).toMatch(/<a class="gallery__next" href="\/work\/tannrieder">.*<\/a><\/div>$/);
});

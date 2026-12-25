// The programs, and the face each one wears. A tile is one shape on one
// colour, so forty of them can stand in a row and still be told apart.
import { esc } from '/core/dom.js';
import { ico } from './kit.js';

export const APPS = [
  { id: 'mail', name: 'Mail', icon: 'inbox', tone: 'ion' }, { id: 'calls', name: 'Calls', icon: 'video', tone: 'green', w: 980 }, { id: 'agenda', name: 'My calendar', icon: 'table', tone: 'red' }, { id: 'chat', name: 'Chat', icon: 'chat', tone: 'violet' }, { id: 'surf', name: 'Web browser', icon: 'sun', tone: 'ion', w: 1200, h: 780 }, { id: 'papers', name: 'My files', icon: 'open', tone: 'solar' },
  { id: 'writer', name: 'Writer', icon: 'text', tone: 'blue', h: 780 }, { id: 'sheets', name: 'Sheets', icon: 'table', tone: 'green', w: 1200 }, { id: 'slides', name: 'Slides', icon: 'screen', tone: 'orange', w: 1200, h: 760 }, { id: 'photo', name: 'Photo editor', icon: 'image', tone: 'deep', w: 1240, h: 780 }, { id: 'draw', name: 'Vector drawing', icon: 'pen', tone: 'solar', w: 1240, h: 780 }, { id: 'bi', name: 'Dashboards', icon: 'chart', tone: 'violet', w: 1240, h: 780 },
  { id: 'tools', name: 'Toolbox', icon: 'tune', tone: 'grey', w: 900 }, { id: 'play', name: 'Break room', icon: 'play', tone: 'pink', w: 900, h: 740 }, { id: 'desksettings', name: 'Desktop settings', icon: 'gear', tone: 'grey', w: 760, h: 640 },
];
export const badge = (a, name) => (a ? `<i class="tile ${a.tone}" aria-hidden="true">${ico(a.icon)}</i>` : `<i class="tile dept" aria-hidden="true">${esc([...name][0] || '·')}</i>`);

import {word} from './studio-i18n.js?v=3.0.0&build=2';
const profiles=[
 ['Instagram','instagram','<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.5" cy="6.6" r=".7"/>'],
 ['Facebook','facebook','<path fill="currentColor" stroke="none" d="M14 23V13h3.5l.6-4H14V7c0-1.6.4-2.4 2.4-2.4H18V1.2C17 .9 15.9.9 15 .9 11.6.9 9.5 3 9.5 6.4V9H6v4h3.5v10z"/>'],
 ['X','twitterx','<path d="M3 3h5l13 18h-5zM21 3l-7.5 8.3M3 21l7.6-8.3"/>'],
 ['TikTok','TikTok','<path d="M14 3h3c.4 3 2 4.7 5 5v3.4a9 9 0 0 1-5-1.7v6a6.6 6.6 0 1 1-7-6.6v3.6a3 3 0 1 0 3.8 3Z"/>'],
 ['Pinterest','pinterest','<circle cx="12" cy="12" r="10"/><path d="M8.8 21 12 9m-4.1 5.2C5 8 12 4.3 15.8 8c3.4 3.5-.5 11.5-4.7 7"/>'],
 ['LinkedIn','linkedin','<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 10v7m4-7v7m0-4c0-4.3 6-4.3 6 0v4"/><circle cx="7" cy="6.7" r=".65"/>'],
 ['Spotify','Spotify','<circle cx="12" cy="12" r="10"/><path d="M5.7 9q6.7-2.4 13 1M7 12.4q5.5-2 10.6.9M8.1 15.6q4.4-1.3 8 .7"/>'],
 ['WhatsApp','whatsapp','<path d="M3 21l1.5-5a9.3 9.3 0 1 1 3.7 4Z"/><path fill="currentColor" stroke="none" d="M8.7 6.8c.9-.3 1.4 1.5 1.9 2.6.2.6-.6 1.1-.9 1.6.8 1.7 1.9 2.7 3.7 3.4l1.4-1.6 3.1 1.6c.4 2.6-2.4 3.6-4.4 2.7-3.1-1.1-6.9-4.9-6.8-8 0-1.3 1.1-2.2 2-2.3Z"/>'],
 ['Telegram','telegram','<path d="m2 11 20-8-4 18-7-6 6-7-9 6zM8 14l1.5 5 2.5-3"/>']
];
const ext='target="_blank" rel="noopener noreferrer"';
export function creator(lang){
 const t=k=>word(lang,k);
 return `<section class="creator"><a class="manual-link" href="https://antoniofradique.net/markettrace-pdf-tutorial" ${ext}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5"/></svg>${t('guide')}</a>
 <div class="author"><span>${t('by')}</span><strong dir="ltr">Antonio Fradique</strong>
 <img src="./src/antonio-fradique.webp" width="104" height="104" loading="lazy" alt="Antonio Fradique">
 <span>${t('more')}</span><a dir="ltr" href="https://AntonioFradique.net" ${ext}>https://AntonioFradique.net</a></div>
 <div class="socials" dir="ltr">${profiles.map(([label,path,icon])=>`<a href="https://antoniofradique.net/${path}" title="${label}" aria-label="${label}" ${ext}><svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg></a>`).join('')}</div></section>`;
}

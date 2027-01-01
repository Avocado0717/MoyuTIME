import { shareGameResult } from '../../shared/3d/game-shell.js';
import { portrait } from './portrait.mjs';

const button = document.getElementById('game-share-btn');
const preview = document.getElementById('gull-photo');
const hint = document.getElementById('photo-hint');
const tr = siteLanguage.text;
let file, hintTimer, generation = 0;

export function clearPhoto() {
  generation++;
  file = null;
  if (preview.href) URL.revokeObjectURL(preview.href);
  preview.removeAttribute('href');
  preview.querySelector('img').removeAttribute('src');
  preview.hidden = hint.hidden = true;
  clearTimeout(hintTimer);
}

// Prepare the PNG before the tap so native sharing keeps its user activation.
export function preparePhoto(renderer,score) {
  const current = generation;
  button.disabled = true;
  try {
    portrait(renderer,score).toBlob(blob=>{
      if (generation!==current) return;
      button.disabled = false;
      if (!blob) return;
      file = new File([blob],'fry-me-'+score+'.png',{type:'image/png'});
      preview.download = file.name;
      preview.href = URL.createObjectURL(file);
      preview.querySelector('img').src = preview.href;
      preview.hidden = false;
    },'image/png');
  } catch {
    button.disabled = false;
  }
}

function notify(message) {
  hint.textContent = message;
  hint.hidden = false;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(()=>hint.hidden=true,4000);
}

export async function sharePhoto(payload) {
  if (!file) return shareGameResult(payload);
  const {title,text,url} = payload;
  const current = generation;
  const data = {files:[file],title,text:text+'\n'+url};
  try {
    if (navigator.share && navigator.canShare?.(data)) {
      await navigator.share(data);
      return current===generation ? 'shared' : 'cancelled';
    }
  } catch (error) {
    if (error.name==='AbortError' || current!==generation) return 'cancelled';
  }

  // X's web intent only accepts text and a URL. Start copying before focus
  // moves to the composer, and keep the photo downloadable on the result card.
  let copied;
  try {
    copied = navigator.clipboard.write([new ClipboardItem({'image/png':file})])
      .then(()=>true,()=>false);
  } catch {
    copied = false;
  }
  const intent = new URL('https://x.com/intent/tweet');
  intent.searchParams.set('text',text);
  intent.searchParams.set('url',url);
  window.open(intent.href,'_blank','noopener,noreferrer');
  const ready = await copied;
  if (current!==generation) return 'cancelled';
  if (ready) {
    const key = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
    notify(tr('照片已复制，粘贴到 X','Paste photo into X','X に写真を貼り付け','X에 사진 붙여넣기')+' · '+key);
    return 'copied';
  }
  preview.click();
  notify(tr('请在 X 中添加下载的照片','Attach the downloaded photo on X','保存した写真を X に添付','저장한 사진을 X에 첨부하세요'));
  return 'downloaded';
}

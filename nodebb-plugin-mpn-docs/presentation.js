'use strict';
const groups = require('./groups.json');
const locales = ['en','vi','zh','ja','ko','de','fr','es','pt-br','id','ru','tr','th','fil'];
const languageTags = {en:'en-GB',zh:'zh-CN','pt-br':'pt-BR'};
const tags = Object.fromEntries(locales.map(locale=>[locale,languageTags[locale]||locale]));
const ui = {
 en:['Documentation','On this page','Overview','Search results','No results found','Previous','Next','This article is not yet translated. The English version is shown.','Copy code','Copied','Note','Tip','Caution','Danger','Other'],
 vi:['Tài liệu','Trên trang này','Tổng quan','Kết quả tìm kiếm','Không tìm thấy kết quả','Trước','Tiếp','Bài viết chưa có bản dịch. Đang hiển thị bản tiếng Anh.','Sao chép mã','Đã sao chép','Ghi chú','Mẹo','Chú ý','Nguy hiểm','Khác'],
 zh:['文档','本页内容','概览','搜索结果','未找到结果','上一页','下一页','本文尚未翻译，显示英文版本。','复制代码','已复制','备注','提示','注意','危险','其他'],
 ja:['ドキュメント','このページの内容','概要','検索結果','結果がありません','前へ','次へ','この記事は未翻訳のため英語版を表示しています。','コードをコピー','コピーしました','注記','ヒント','注意','危険','その他'],
 ko:['문서','이 페이지에서','개요','검색 결과','검색 결과가 없습니다','이전','다음','번역이 없어 영어 버전을 표시합니다.','코드 복사','복사됨','참고','팁','주의','위험','기타'],
 de:['Dokumentation','Auf dieser Seite','Übersicht','Suchergebnisse','Keine Ergebnisse gefunden','Zurück','Weiter','Dieser Artikel ist noch nicht übersetzt. Die englische Version wird angezeigt.','Code kopieren','Kopiert','Hinweis','Tipp','Achtung','Gefahr','Sonstiges'],
 fr:['Documentation','Sur cette page','Vue d’ensemble','Résultats de recherche','Aucun résultat','Précédent','Suivant','Cet article n’est pas encore traduit. La version anglaise est affichée.','Copier le code','Copié','Note','Astuce','Attention','Danger','Autres'],
 es:['Documentación','En esta página','Resumen','Resultados de búsqueda','No se encontraron resultados','Anterior','Siguiente','Este artículo aún no está traducido. Se muestra la versión en inglés.','Copiar código','Copiado','Nota','Consejo','Precaución','Peligro','Otros'],
 'pt-br':['Documentação','Nesta página','Visão geral','Resultados de pesquisa','Nenhum resultado','Anterior','Próximo','Este artigo ainda não foi traduzido. A versão em inglês é exibida.','Copiar código','Copiado','Nota','Dica','Atenção','Perigo','Outros'],
 id:['Dokumentasi','Di halaman ini','Ikhtisar','Hasil pencarian','Tidak ada hasil','Sebelumnya','Berikutnya','Artikel ini belum diterjemahkan. Versi bahasa Inggris ditampilkan.','Salin kode','Disalin','Catatan','Tips','Perhatian','Bahaya','Lainnya'],
 ru:['Документация','На этой странице','Обзор','Результаты поиска','Ничего не найдено','Назад','Далее','Эта статья ещё не переведена. Показана английская версия.','Копировать код','Скопировано','Примечание','Совет','Внимание','Опасность','Другое'],
 tr:['Dokümantasyon','Bu sayfada','Genel bakış','Arama sonuçları','Sonuç bulunamadı','Önceki','Sonraki','Bu makale henüz çevrilmedi. İngilizce sürüm gösteriliyor.','Kodu kopyala','Kopyalandı','Not','İpucu','Dikkat','Tehlike','Diğer'],
 th:['เอกสาร','ในหน้านี้','ภาพรวม','ผลการค้นหา','ไม่พบผลลัพธ์','ก่อนหน้า','ถัดไป','บทความนี้ยังไม่ได้แปล จึงแสดงฉบับภาษาอังกฤษ','คัดลอกโค้ด','คัดลอกแล้ว','หมายเหตุ','เคล็ดลับ','ข้อควรระวัง','อันตราย','อื่น ๆ'],
 fil:['Dokumentasyon','Sa pahinang ito','Pangkalahatang-ideya','Mga resulta ng paghahanap','Walang nakitang resulta','Nakaraan','Susunod','Hindi pa naisalin ang artikulong ito. Ipinapakita ang bersiyong Ingles.','Kopyahin ang code','Nakopya','Tala','Tip','Babala','Panganib','Iba pa'],
};
const keys=['docs','toc','overview','results','empty','previous','next','fallback','copy','copied','note','tip','caution','danger','other'];
function normalizeLocale(value) {
 if(typeof value!=='string') return null;
 const lower=value.toLowerCase();
 if(lower==='zh-cn') return 'zh';
 if(lower==='pt') return 'pt-br';
 if(/^en(?:-[a-z]+)?$/.test(lower)) return 'en';
 return locales.includes(lower)?lower:null;
}
function strings(locale) { return Object.fromEntries(keys.map((key,i)=>[key,(ui[locale]||ui.en)[i]])); }
function selectLocale(explicit,route,configured) {
 return normalizeLocale(explicit)||normalizeLocale(route)||normalizeLocale(configured)||'en';
}
function sidebar(pages,locale,selected,href) {
 const used=new Set();
 const item=slug=>{
  const p=pages.get(locale+'/'+slug)||pages.get('en/'+slug);
  if(!p) return null;
  used.add(slug);
  return {title:p.title,href:href(locale,slug),slug,selected:slug===selected};
 };
 const result=groups.map(group=>({
  label:group.labels[locale]||group.label,
  items:group.slugs.map(item).filter(Boolean),
 })).filter(group=>group.items.length);
 const extra=[...new Set([...pages.values()].filter(p=>p.locale===locale||p.locale==='en').map(p=>p.slug))].filter(slug=>!used.has(slug)).sort().map(item).filter(Boolean);
 if(extra.length) result.push({label:strings(locale).other,items:extra});
 return result;
}
// Existing snapshots represented Starlight admonitions as labelled blockquotes.
// Recreate accessible callouts from cleaned HTML; only fixed kind strings are emitted.
function decorate(html, locale) {
 const t=strings(locale);
 return html.replace(/<blockquote>\s*<p>\s*<strong>(note|tip|caution|danger)<\/strong>([\s\S]*?)<\/blockquote>/gi,(_,kind,body)=>{
  kind=kind.toLowerCase();
  const icons={note:'circle-info',tip:'lightbulb',caution:'triangle-exclamation',danger:'circle-exclamation'};
  return '<aside class="mpn-doc-callout mpn-doc-'+kind+'"><div class="mpn-doc-callout-title"><i aria-hidden="true" class="fa-solid fa-'+icons[kind]+'"></i> '+t[kind]+'</div><div><p>'+body+'</div></aside>';
 });
}
module.exports={locales,tags,normalizeLocale,selectLocale,strings,sidebar,decorate};

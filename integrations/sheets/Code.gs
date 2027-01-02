// Script properties: SHEETS_SYNC_TOKEN, SHEET_ID, ALERT_EMAIL.
function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  const body = JSON.parse(e.postData.contents);
  if (!props.getProperty("SHEETS_SYNC_TOKEN") || body.token !== props.getProperty("SHEETS_SYNC_TOKEN")) throw Error("Unauthorized");
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const book = SpreadsheetApp.openById(props.getProperty("SHEET_ID"));
    const getTab = name => book.getSheetByName(name) || book.insertSheet(name);
    function replace(name, cols, rows) {
      const tab = getTab(name);
      const safe = v => typeof v === "string" && /^[\s]*[=+@-]/.test(v) ? "'" + v : v;
      const data = [cols, ...rows.map(row => cols.map(c => safe(row[c] ?? "")))];
      const old = tab.getLastRow();
      if (data.length > tab.getMaxRows()) tab.insertRowsAfter(tab.getMaxRows(), data.length - tab.getMaxRows());
      tab.getRange(1, 1, data.length, cols.length).setValues(data);
      if (old > data.length) tab.getRange(data.length+1, 1, old-data.length, cols.length).clearContent();
    }
    replace("OrderLines", ["order","sku","name","quantity","amount","status","source","channel","created","completed"], body.lines);
    replace("CRM", ["name","orders","segment","gift","source"], body.customers);
    replace("Inventory", ["sku","name","available","threshold","low"], body.stock);
    replace("Traffic", ["channel","source","sessions","converted"], body.traffic);
    const email = props.getProperty("ALERT_EMAIL");
    if (email) {
      const tab = getTab("NotificationState");
      const seen = new Set(tab.getLastRow() > 1 ? tab.getRange(2,1,tab.getLastRow()-1,1).getValues().flat() : []);
      const current = new Set(body.lines.map(l => "order/" + l.order));
      body.stock.filter(p => p.low).forEach(p => current.add("stock/" + p.sku));
      const fresh = [...current].filter(k => !seen.has(k));
      if (fresh.length) MailApp.sendEmail(email, "Mộc Chi Thảo · Đơn mới và cảnh báo kho", fresh.join("\n"));
      replace("NotificationState", ["key"], [...current].map(key => ({key})));
    }
    return ContentService.createTextOutput(JSON.stringify({ok:true})).setMimeType(ContentService.MimeType.JSON);
  } finally { lock.releaseLock(); }
}

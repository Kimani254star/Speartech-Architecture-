/* Tells the Support Hub that a signed-in user is using this app. */
(function () {
  var tag = document.currentScript, app = tag.dataset.app, key = tag.dataset.key, last = 0, who = '';
  function email() {
    try { var j = JSON.parse(localStorage.getItem(key) || sessionStorage.getItem(key)); return (j.user && j.user.email) || j.email || ''; } catch (e) { return ''; }
  }
  function report() {
    var e = email(); if (!e || document.hidden || (e === who && Date.now() - last < 300000)) return;
    who = e; last = Date.now();
    var k = 'sb_publishable_x-dPR7pzhvJgag9soW0I8w_yfKTmi6A';
    fetch('https://xglsampckermarjpczdf.supabase.co/rest/v1/rpc/acx_report_usage', { method: 'POST',
      headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_app: app, p_user: e }) }).catch(function () {});
  }
  setInterval(report, 15000);
})();

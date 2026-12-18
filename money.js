// The Money page: what came in, what went out, and debts both ways. Rules are in logic.js, the form in plan.js.
// Anything dated ahead (a planned payment, a debt to settle later) shows in its own colour and is not counted yet.
const startMoney = ({ $, esc, fmtDay, getData, save, render, toast, openForm }) => {
  const tenge = (n) => `${n.toLocaleString("en-GB")} ₸`;
  const short = (key) => fmtDay(key, { day: "numeric", month: "short" });
  const STATE = { coming: "Coming", due: "Due today", late: "Late", paid: "Settled" };
  let today = Grow.dayKey(), month = today.slice(0, 7), showPaid = false;

  $("view-money").innerHTML = `<div class="page">
    <h1>Money</h1><p id="moneyText"></p>
    <div class="planbar"><button class="ghost" data-addmoney="out">Add spending</button><button class="ghost" data-addmoney="in">Add income</button><button class="ghost" data-addmoney="owe">Add debt</button></div>
    <dl id="moneyStats"></dl>
    <section><h2>Debts</h2><p id="debtText"></p><div id="debtList"></div><button class="plain" id="paidToggle"></button></section>
    <section><div class="monthhead"><button class="round" id="monthBack" aria-label="Previous month">‹</button><h2 id="monthName"></h2><button class="round" id="monthNext" aria-label="Next month">›</button></div>
      <div id="catBars"></div><div id="moneyList"></div></section></div>`;

  const debtRow = (x) => {
    const state = Grow.debtState(x, today), when = x.paid ? `settled ${short(x.paid)}` : x.due ? `by ${short(x.due)}` : "no date set";
    return `<div class="money debt ${state}"><button class="item" data-edititem="money" data-id="${x.id}">${esc(x.note || Grow.MONEY[x.type])}
      <small>${Grow.MONEY[x.type]}, ${STATE[state].toLowerCase()}, ${when}</small></button><span class="sum">${tenge(x.amount)}</span>
      ${x.paid ? "" : `<button class="ghost" data-settle="${x.id}" aria-label="Mark ${esc(x.note || "debt")} as settled">Settled</button>`}</div>`;
  };
  const row = (x) => {
    const ahead = x.date > today, sign = x.type === "in" ? "+" : "−";
    return `<div class="money ${x.type}${ahead ? " coming" : ""}"><button class="item" data-edititem="money" data-id="${x.id}">${esc(x.note || x.category)}
      <small>${short(x.date)}, ${esc(x.category)}${ahead ? ", planned" : ""}</small></button><span class="sum">${sign}${tenge(x.amount)}</span></div>`;
  };

  function renderPage(now) {
    today = now;
    const data = getData(), m = Grow.moneyMonth(data, month, today), name = fmtDay(`${month}-01`, { month: "long", year: "numeric" });
    $("moneyText").textContent = data.money.length ? `Left from everything written down: ${tenge(m.left)}.` : "Write down what comes in and goes out, to see where the money goes.";
    $("moneyStats").innerHTML = [["received this month", m.income], ["spent this month", m.spent], ["I owe", m.owe], ["owed to me", m.owed]].map(([t, v]) => `<div><dt>${t}</dt><dd>${tenge(v)}</dd></div>`).join("");
    $("moneyStats").hidden = !data.money.length;
    const debts = data.money.filter((x) => x.type.startsWith("owe")).sort((a, b) => !!a.paid - !!b.paid || (a.due ?? "9").localeCompare(b.due ?? "9"));
    const open = debts.filter((x) => !x.paid), paid = debts.length - open.length, late = open.filter((x) => Grow.debtState(x, today) !== "coming").length;
    $("debtText").textContent = !debts.length ? "No debts written down." : !open.length ? "All debts are settled." : late ? `${late} to settle now. Debts still ahead are in lilac.` : "Nothing due yet. Debts still ahead are in lilac.";
    $("debtList").innerHTML = (showPaid ? debts : open).map(debtRow).join("");
    $("paidToggle").hidden = !paid;
    $("paidToggle").textContent = showPaid ? "Hide settled debts" : `Show settled debts (${paid})`;
    $("monthName").textContent = name;
    $("monthNext").disabled = month >= Grow.addDays(today, 62).slice(0, 7);
    const most = m.byCat[0]?.[1] ?? 1;
    $("catBars").innerHTML = m.byCat.map(([c, n]) => `<div class="bar"><span>${esc(c)}</span><i style="--w:${Math.max(n / most, 0.02)}"></i><b>${tenge(n)}</b></div>`).join("");
    const list = data.money.filter((x) => !x.type.startsWith("owe") && x.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
    $("moneyList").innerHTML = list.length ? list.map(row).join("") : `<p>Nothing written down for ${name}.</p>`;
  }

  const shift = (n) => { const [y, mo] = month.split("-").map(Number), d = new Date(y, mo - 1 + n, 1); month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; render(); };
  $("monthBack").onclick = () => shift(-1);
  $("monthNext").onclick = () => shift(1);
  $("paidToggle").onclick = () => { showPaid = !showPaid; render(); };
  $("view-money").addEventListener("click", (e) => {
    const type = e.target.dataset.addmoney;
    if (type) openForm("money", null, null, { type, date: today, category: type === "in" ? "Стипендия" : "Басқа", amount: null });
    const x = e.target.dataset.settle && getData().money.find((y) => y.id === e.target.dataset.settle);
    if (x) { x.paid = today; save(); render(); toast(`Settled: ${x.note || Grow.MONEY[x.type]}`, () => { x.paid = null; }); }
  });
  return { renderPage };
};

// ===== Shared data: paints (read from rates.xml, with a fallback copy) =====
var fallbackPaints = [
  {name:"Economy Distemper",type:"Interior",price:180,coverage:120},
  {name:"Interior Emulsion",type:"Interior",price:350,coverage:100},
  {name:"Premium Emulsion",type:"Interior",price:520,coverage:110},
  {name:"Exterior Weatherproof",type:"Exterior",price:450,coverage:90}];
var usedFallback = false;

function loadPaints() {
  return fetch("rates.xml").then(function (r) { return r.text(); }).then(function (text) {
    var xml = new DOMParser().parseFromString(text, "application/xml");
    if (xml.getElementsByTagName("parsererror").length) { throw new Error("bad xml"); }
    var list = [], items = xml.getElementsByTagName("paint");
    for (var i = 0; i < items.length; i++) {
      var get = function (tag) { return items[i].getElementsByTagName(tag)[0].textContent; };
      list.push({name:get("name"),type:get("type"),price:Number(get("price")),coverage:Number(get("coverage"))});
    }
    return list;
  }).catch(function () { usedFallback = true; return fallbackPaints; });
}
function $(id) { return document.getElementById(id); }
function num(id) { var v = parseFloat($(id).value); return isNaN(v) ? 0 : v; }
function rupees(n) { return "\u20B9" + n.toLocaleString("en-IN", {maximumFractionDigits:0}); }

// ===== Feature 1: mobile menu =====
$("menuBtn").addEventListener("click", function () { $("nav").classList.toggle("open"); });

// ===== Feature 2: dark / light theme (remembered) =====
function setTheme(dark) {
  document.body.classList.toggle("dark", dark);
  $("themeBtn").textContent = dark ? "Light mode" : "Dark mode";
  try { localStorage.setItem("dark", dark ? "1" : "0"); } catch (e) {}
}
var saved = "0"; try { saved = localStorage.getItem("dark"); } catch (e) {}
setTheme(saved === "1");
$("themeBtn").addEventListener("click", function () { setTheme(!document.body.classList.contains("dark")); });

// ===== Calculator page =====
if ($("roomForm")) {
  var rooms = [], paints = [];
  var DOOR = 21, WINDOW = 15;

  // Feature 3: choosing a paint fills price and coverage
  loadPaints().then(function (list) {
    paints = list;
    $("paintType").innerHTML = list.map(function (p, i) { return "<option value='" + i + "'>" + p.name + "</option>"; }).join("");
    fillPaint();
  });
  function fillPaint() {
    var p = paints[$("paintType").value];
    if (p) { $("price").value = p.price; $("cov").value = p.coverage; showBill(); }
  }
  $("paintType").addEventListener("change", fillPaint);

  // Feature 4: live colour preview
  $("color").addEventListener("input", function () { $("swatch").style.background = $("color").value; });

  // Feature 5: add / remove rooms with validation and DOM updates
  $("roomForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var r = {name:$("rName").value.trim() || "Room " + (rooms.length + 1), l:num("len"), w:num("wid"), h:num("hei")};
    if (r.l <= 0 || r.w <= 0 || r.h <= 0) { $("roomErr").textContent = "Enter length, width and height greater than 0."; return; }
    $("roomErr").textContent = "";
    var area = 2 * (r.l + r.w) * r.h + ($("ceil").checked ? r.l * r.w : 0) - num("doors") * DOOR - num("wins") * WINDOW;
    r.area = Math.max(area, 0);
    rooms.push(r);
    $("len").value = ""; $("wid").value = ""; $("rName").value = "";
    showRooms(); showBill();
  });
  function showRooms() {
    var body = $("roomBody"); body.innerHTML = "";
    rooms.forEach(function (r, i) {
      var tr = document.createElement("tr");
      tr.innerHTML = "<td></td><td>" + r.l + " x " + r.w + " x " + r.h + "</td><td>" + r.area.toFixed(1) + "</td><td><button class='rm'>Remove</button></td>";
      tr.firstChild.textContent = r.name;
      tr.querySelector("button").addEventListener("click", function () { rooms.splice(i, 1); showRooms(); showBill(); });
      body.appendChild(tr);
    });
  }
  function showBill() {
    var b = $("bill");
    if (!rooms.length) { b.textContent = "Add at least one room to see the estimate."; return; }
    var cov = num("cov"), coats = num("coats");
    if (cov <= 0 || coats <= 0) { b.textContent = "Coverage and coats must be greater than 0."; return; }
    var area = rooms.reduce(function (s, r) { return s + r.area; }, 0);
    var exact = area * coats / cov, litres = Math.ceil(exact);
    var paint = litres * num("price"), labour = area * num("labour");
    var gst = (paint + labour) * num("gst") / 100;
    b.innerHTML = "<span>Total area</span><span>" + area.toFixed(1) + " sq ft</span>" +
      "<span>Paint needed</span><span>" + exact.toFixed(1) + " L (buy " + litres + " L)</span>" +
      "<span>Paint cost</span><span>" + rupees(paint) + "</span><span>Labour</span><span>" + rupees(labour) + "</span>" +
      "<span>GST</span><span>" + rupees(gst) + "</span><span class='total'>Total</span><span class='total'>" + rupees(paint + labour + gst) + "</span>";
  }
  ["price", "cov", "coats", "labour", "gst"].forEach(function (id) { $(id).addEventListener("input", showBill); });
  showBill();
}

// ===== Paint guide page: Feature 6, table search =====
if ($("filter")) {
  $("filter").addEventListener("input", function () {
    var q = $("filter").value.toLowerCase();
    var rows = document.querySelectorAll("#guideTable tbody tr");
    for (var i = 0; i < rows.length; i++) {
      rows[i].style.display = rows[i].textContent.toLowerCase().indexOf(q) > -1 ? "" : "none";
    }
  });
}

// ===== Rates page: XML table + well-formed checker =====
if ($("rateBody")) {
  loadPaints().then(function (list) {
    $("rateBody").innerHTML = list.map(function (p) {
      return "<tr><td>" + p.name + "</td><td>" + p.type + "</td><td>" + p.price + "</td><td>" + p.coverage + "</td></tr>";
    }).join("");
    $("rateNote").textContent = usedFallback ? "rates.xml could not be fetched (open the site through a web server or GitHub Pages). Showing built-in copy of the same data." : "Data loaded from rates.xml.";
  });
  $("xmlForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var doc = new DOMParser().parseFromString($("xmlText").value, "application/xml");
    var bad = doc.getElementsByTagName("parsererror").length > 0;
    $("xmlResult").textContent = bad ? "Not well-formed: check closing tags and nesting." : "Well-formed XML. Root element: <" + doc.documentElement.nodeName + ">";
    $("xmlResult").className = bad ? "err" : "ok";
  });
}

// ===== Contact page: form validation =====
if ($("contactForm")) {
  $("contactForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var errors = {
      name: $("name").value.trim().length < 3 ? "Enter your full name (3+ letters)." : "",
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($("email").value) ? "" : "Enter a valid email address.",
      phone: /^[6-9]\d{9}$/.test($("phone").value) ? "" : "Enter a 10-digit mobile number.",
      service: $("service").value === "" ? "Choose a service." : "",
      msg: $("msg").value.trim().length < 10 ? "Message must be at least 10 characters." : ""
    };
    var valid = true;
    for (var k in errors) { $(k + "Err").textContent = errors[k]; if (errors[k]) valid = false; }
    $("formResult").textContent = valid ? "Thank you, " + $("name").value.trim() + ". We will contact you soon." : "";
    $("formResult").className = "ok";
    if (valid) { $("contactForm").reset(); }
  });
}

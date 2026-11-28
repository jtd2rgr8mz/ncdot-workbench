// ---------- which device records count ----------
// The ITS layer is an inventory of equipment of every kind. A camera for a turn must be at a road location. Not counted:
// Encoders whose location names a control room (STOC, MRTMC), cameras marked OFFLINE, and Division camera IDs whose record
// sits at the centre (name starts D##- and equals its location). Signs (DMS) are kept here; a sign that names another
// interstate is set aside in the sign check below.
function devRead(d) {
  if (d.dms) return "";
  if (/\b(STOC|MRTMC)\b/i.test(d.descr || "")) return "location names a control room: control-room equipment, not a road camera";
  if (/OFFLINE/i.test(d.name || "")) return "the name marks the camera out of service";
  if (/^D\d{2}-/.test(d.name || "") && d.name === d.descr) return "Division camera ID whose name equals its location: the record sits at the centre, not at the camera";
  return ""; }


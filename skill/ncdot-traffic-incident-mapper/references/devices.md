# The device read: which ITS records count

This skill's own copy of the device read (copied 2026-12-19 from the method it was decided in, 2026-11-03; the
separate detour skill keeps its own copy). `device_read` in `scripts/ncdot_tim.py` applies it, for both `ncdot_tim.py
devices` and `locate.py`.

The ITS layer (`NCDOT_ITSDevices` layer 0) is an inventory of equipment of every kind, not a camera list. Its entries
are reliable; what matters is reading them correctly.
- DeviceType says what the equipment is. Take it as given: an entry named "… CCTV" but typed Radio is a radio.
- A camera for a turn is an Encoder whose LocationDescr is a road location. Encoders whose LocationDescr names a
  control centre (seen: STOC, MRTMC) are control-room equipment and don't count, whatever their plotted position.
- A name marking a camera out of service (seen: "05-1320 CCTV OFFLINE CONST") means there is no working camera there.
- An entry whose Name equals its LocationDescr and gives a Division camera ID (for example "D05-1041.5 …",
  "D06-1409 …") is the record of a camera sited elsewhere (the operations map puts these at I-40 EB MM 311 and I-74
  Exit 213). Its plotted point is at the centre, so don't count it.
- A message sign whose name names a different interstate from the affected one is an inventory error (wrongRoute).
  Never pick it.
- Where a live camera matches an operations-map camera by position (within 500 ft), the reviewer question names both
  (live names are newer: CCTV05-I40-289M_WADE = ops D05-1026).

On #1 this read keeps 22 of 44 Encoder entries. It drops the three Blue Ridge Rd courses because the data says that
turn has no working camera.

Both of this skill's scripts apply this read through one function, `device_read` in `ncdot_tim.py`. `devices` marks
each record as counting or not and gives the reason; with `--route` it also rejects signs naming another
interstate. `locate.py` doesn't let control-room equipment or a camera sited elsewhere anchor a location (their
plotted point isn't where they watch the road). It lets an OFFLINE camera anchor, but not verify or watch the queue.
Its report lists each record it didn't count. The read keys on the patterns seen so far (STOC and MRTMC; "OFFLINE" in
the name; a "Dnn-" ID with Name equal to LocationDescr). A new centre name or out-of-service marking needs adding there.


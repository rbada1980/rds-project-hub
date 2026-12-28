// Beginner material for lessons 1-4 of each course (flowchart, words, plain explanations) and the Elements cards.
import { LEARN2, ELEMENTS2 } from "./trainingLearn2.js";
export const LEARN = {
  a1: {
    explain: [
      { h: "The big picture", t: "A building starts as the engineer's design. Steel bars (rebar) go inside the concrete to make it strong. Our job is to show exactly which bars, where they go and how long they are, so the factory can make them and the site crew can fix them in place." },
      { h: "What you will make", t: "Two things: placing drawings (where each bar goes) and bar lists (a table of every bar with its size, length, shape and quantity)." },
      { h: "Why accuracy matters", t: "A bar that is 2 in too short cannot be fixed on site. Wrong drawings cost money and time, so every job is checked before it is sent." },
    ],
    words: [["Rebar", "Steel bars inside concrete"], ["Placing drawing", "Drawing that shows where bars go"], ["Bar list", "Table of bars to cut and bend"], ["Fabricator", "The factory that cuts and bends bars"], ["RFI", "Request for Information: a written question to the engineer"], ["Revision", "A new version of a drawing after a change"], ["General notes", "Rules written on the drawings: cover, laps, grade"]],
    flow: {
      title: "Job flow: from drawings to site",
      who: [["Engineer", "designs", "#60a5fa"], ["You (detailer)", "details", "#f97316"], ["Fabricator", "cuts and bends", "#a78bfa"], ["Site crew", "places the bars", "#22c55e"]],
      steps: [
        { t: "Receive documents", d: "Get the structural drawings, notes and specifications.", o: "Check it is the latest revision" },
        { t: "Read the notes", d: "Mark cover, bar grade, lap lengths and special rules.", o: "Write down your questions" },
        { t: "Ask (RFI)", d: "Send a written question for anything unclear.", o: "Wait for the answer" },
        { t: "Draw placing drawings", d: "Show every bar: size, spacing, hooks and cover.", o: "AutoCAD drawings" },
        { t: "Make bar lists", d: "List mark, quantity, size, length and shape of each bar.", o: "Bar list" },
        { t: "Check", d: "You check first. Then your Team Leader checks.", o: "Comments fixed" },
        { t: "Send", d: "Send drawings and lists with a transmittal.", o: "Copy kept" },
        { t: "Comments and revisions", d: "Fix comments and send the next revision.", o: "Revision logged" },
      ],
      loop: "If the engineer changes something, go back to Draw placing drawings.",
    },
  },
  a2: {
    explain: [
      { h: "Units", t: "US drawings use feet and inches. 7'-6\" means 7 feet 6 inches. If the units are wrong, every length is wrong." },
      { h: "Layers", t: "A layer is like a clear sheet. Concrete is on one sheet, bars on another, dimensions on another. You can hide a sheet to see the others clearly." },
      { h: "Template", t: "The company template already has the right units, layers, text sizes and title block. Always start from it." },
    ],
    words: [["UNITS", "Command that sets feet and inches"], ["Layer", "A named sheet to keep items apart"], ["Template", "A ready-made starting file (.dwt)"], ["Model space", "Where you draw at full size"], ["Layout", "The sheet you plot"], ["SAVEAS", "Command to save with a new name"]],
    flow: {
      title: "Set up a drawing",
      steps: [
        { t: "Open the RDS template", d: "Do not start from a blank file.", o: "New drawing" },
        { t: "Check the units", d: "Type UNITS. It must show feet and inches.", o: "Units correct" },
        { t: "Check the layers", d: "Open the layer list. Find CONC, REBAR, DIM, TEXT.", o: "Layers found" },
        { t: "Set the current layer", d: "Pick the right layer before you draw each item.", o: "Items on correct layers" },
        { t: "Draw", d: "Concrete first, then bars, then dimensions and text.", o: "Drawing" },
        { t: "Save often", d: "Use SAVEAS with the project name. Save every few minutes.", o: "Safe file" },
      ],
      table: { title: "Standard layers", head: ["Layer", "Colour", "Put here"], rows: [["CONC", "Blue", "Concrete outlines"], ["REBAR", "Orange", "All bars"], ["DIM", "Green", "Dimensions"], ["TEXT", "White", "Notes and tags"], ["CENTER", "Cyan", "Centre lines"]] },
    },
  },
  a3: {
    explain: [
      { h: "Why exact", t: "If you click by eye, a length can be off by a fraction of an inch. Small errors add up to wrong bar lengths." },
      { h: "Type the length", t: "Start a command, click the first point, type the length and press Enter. AutoCAD draws exactly that length." },
      { h: "Snaps", t: "OSNAP makes the cursor jump to exact points (end, middle, centre). Press F3 to switch it on." },
    ],
    words: [["Polyline (PL)", "Connected lines drawn as one object"], ["Offset (O)", "Copy a line parallel at a set distance"], ["Trim (TR)", "Cut a line at another line"], ["Extend (EX)", "Stretch a line to another line"], ["OSNAP (F3)", "Snap to exact points"], ["ORTHO (F8)", "Draw only straight left-right or up-down"], ["DIM", "Add a dimension"]],
    flow: {
      title: "Draw a footing plan",
      steps: [
        { t: "Draw the outline", d: "Use PLINE. Type 7' for each side.", o: "7 ft square" },
        { t: "Offset for cover", d: "Use OFFSET, type 3 in, click inside.", o: "Cover line" },
        { t: "Draw centre lines", d: "Use LINE with OSNAP midpoint.", o: "Centre lines" },
        { t: "Add dimensions", d: "Use DIM on the outline.", o: "Sizes shown" },
        { t: "Check", d: "Use LIST or DIST to read the real length.", o: "Exact lengths" },
      ],
      table: { title: "Commands you will use every day", head: ["Command", "Short key", "What it does"], rows: [["LINE", "L", "Draw a line"], ["POLYLINE", "PL", "Draw connected lines"], ["OFFSET", "O", "Copy parallel"], ["TRIM", "TR", "Cut at an edge"], ["EXTEND", "EX", "Stretch to an edge"], ["MOVE", "M", "Move objects"], ["COPY", "CO", "Copy objects"], ["DIMENSION", "DIM", "Add a dimension"], ["ERASE", "E", "Delete objects"]] },
    },
  },
  a4: {
    explain: [
      { h: "Plan", t: "A plan is a view from above. It shows where each footing, column and beam is." },
      { h: "Schedule", t: "A table that lists the size and bars of each footing, column or beam by its mark (F1, C2, B3)." },
      { h: "Section and detail", t: "A section is a cut through a member, so you can see the bars inside. A detail is a close-up of one spot." },
      { h: "General notes", t: "Rules for the whole job. They apply even if they are not drawn." },
    ],
    words: [["Mark", "The name of an item, like F1 or C2"], ["Schedule", "Table of sizes and bars"], ["Section", "A cut view that shows the inside"], ["Detail", "A close-up of one spot"], ["Revision cloud", "A cloud line around a changed area"], ["Title block", "Box with job name, sheet number and revision"], ["Grid line", "Reference line (A, B, 1, 2) used to locate items"]],
    flow: {
      title: "How to read a drawing set",
      steps: [
        { t: "Title block", d: "Check the job name, sheet and revision.", o: "Right sheet" },
        { t: "General notes", d: "Read cover, grade, laps and special rules.", o: "Rules noted" },
        { t: "Plan", d: "Find the footing or column and its mark.", o: "Mark found" },
        { t: "Schedule", d: "Read the size and bars for that mark.", o: "Size and bars" },
        { t: "Section and detail", d: "See how the bars are placed and bent.", o: "Bar shape" },
        { t: "Revision clouds", d: "See what changed since last time.", o: "Changes known" },
        { t: "Write questions", d: "Anything unclear becomes an RFI.", o: "RFI list" },
      ],
      table: { title: "Where do I find it?", head: ["I need", "Look at"], rows: [["Size of a footing", "Footing schedule"], ["Cover", "General notes"], ["How a bar is bent", "Details and sections"], ["Where a footing is", "Plan"], ["What changed", "Revision clouds and revision table"]] },
    },
  },
  t1: {
    explain: [
      { h: "One model", t: "In Tekla you build the steel building once, in 3D. You do not draw each view by hand." },
      { h: "Many outputs", t: "From the model Tekla gives drawings, bolt lists, material lists and machine files." },
      { h: "Why it is better", t: "If you change a beam in the model, every drawing and list updates." },
    ],
    words: [["Model", "The 3D building of steel"], ["Part", "One piece, like a beam or plate"], ["Assembly", "Several parts joined, made in the shop"], ["Profile", "The shape of the steel section"], ["Grid", "Reference lines that place columns"], ["Connection", "How two members are joined"], ["Numbering", "Giving each part and assembly a mark"], ["NC file", "File that runs a cutting or drilling machine"]],
    flow: {
      title: "Steel job flow in Tekla",
      steps: [
        { t: "Grid and levels", d: "Set up the reference lines and heights.", o: "Grid" },
        { t: "Model columns and beams", d: "Place the main steel.", o: "Frame" },
        { t: "Add connections", d: "Plates, bolts and welds.", o: "Joined frame" },
        { t: "Number parts", d: "Same parts get the same mark.", o: "Marks" },
        { t: "Clash check", d: "Find parts that hit each other. Fix the model.", o: "No clashes" },
        { t: "Make drawings", d: "General arrangement, assembly and part drawings.", o: "Drawings" },
        { t: "Reports and NC files", d: "Material list, bolt list, machine files.", o: "Lists and files" },
        { t: "Check and issue", d: "Final check, review, then send.", o: "Issued" },
      ],
      loop: "If anything is wrong, fix the model, then update the drawings.",
    },
  },
  t2: {
    explain: [
      { h: "Grid", t: "Grid lines are the lines on the structural plan, like A, B, C and 1, 2, 3. Columns sit where they cross." },
      { h: "Levels", t: "A level is a height. For example Level 1 = 0 ft and Level 2 = 14 ft." },
      { h: "Views", t: "Views are ways to look at the model: plan (from above), elevation (from the side) and 3D." },
    ],
    words: [["Grid", "Lines that locate columns"], ["Level", "A height in the building"], ["View", "A way of looking at the model"], ["Work plane", "The flat surface you model on"], ["Snap", "Jump to an exact point"], ["Pan / Zoom / Rotate", "Move, enlarge and turn the view"]],
    flow: {
      title: "Set up the grid and levels",
      diagram: "grid",
      steps: [
        { t: "Read the grid on the drawing", d: "Note the names and the distances.", o: "Notes" },
        { t: "Create the grid", d: "Type the same names and distances.", o: "Grid in Tekla" },
        { t: "Add levels", d: "Create Level 1, Level 2 with correct heights.", o: "Levels" },
        { t: "Create views", d: "Make a plan and an elevation view.", o: "Views" },
        { t: "Compare", d: "Check each distance against the drawing.", o: "Match" },
      ],
    },
  },
  t3: {
    explain: [
      { h: "Profile", t: "A profile is the shape of the steel section, like an I, a tube or an angle." },
      { h: "Reading the name", t: "W14x90: W means wide flange, 14 is the depth in inches and 90 is the weight in pounds per foot." },
      { h: "Grade", t: "Grade tells the strength of the steel. A992 is the usual grade for W shapes." },
    ],
    words: [["Profile", "Shape of the steel section"], ["Wide flange (W)", "I-shaped beam or column"], ["HSS", "Hollow structural section (tube)"], ["Angle (L)", "Two legs at 90 degrees"], ["Channel (C)", "C-shaped section"], ["Plate (PL)", "Flat steel plate"], ["Flange", "The wide top and bottom parts of a W"], ["Web", "The thin middle part of a W"]],
    flow: {
      title: "Pick the right profile",
      diagram: "profile",
      steps: [
        { t: "Read the drawing", d: "Find the profile name, like W14x90.", o: "Name" },
        { t: "Pick it in the catalog", d: "Choose the same name. Do not type it by hand.", o: "Profile set" },
        { t: "Check the grade", d: "W shapes: A992. Plates: A36.", o: "Grade set" },
        { t: "Check the weight", d: "Length x weight per foot gives total weight.", o: "Weight checked" },
      ],
      table: { title: "Common shapes", head: ["Shape", "Example", "Used for"], rows: [["W", "W14x90", "Columns and beams"], ["HSS", "HSS6x6x1/4", "Columns and braces"], ["L", "L4x4x1/4", "Small braces"], ["C", "C10x15.3", "Stairs and edges"], ["PL", "PL3/4x12", "Base plates, tabs"]] },
    },
  },
  t4: {
    explain: [
      { h: "Pick points", t: "A beam needs two points: start and end. A column needs one point and a height." },
      { h: "Position", t: "Position decides which side or level the part sits on. A wrong depth setting moves a beam up or down." },
      { h: "Order", t: "Model columns first, then main beams, then smaller members." },
    ],
    words: [["Pick point", "A point you click to place a part"], ["Position", "Where the part sits on its line"], ["Plane", "The flat surface for placing"], ["Rotation", "Turning the part around its length"], ["Depth", "Moves the part toward or away from you"], ["Top of steel", "Height of the top of a beam"]],
    flow: {
      title: "Model a simple frame",
      steps: [
        { t: "Model the columns", d: "Pick the base point on the grid, set the height.", o: "Columns" },
        { t: "Check the level", d: "Make sure the top is at the right level.", o: "Levels correct" },
        { t: "Model the main beams", d: "Pick start and end at the columns.", o: "Main beams" },
        { t: "Add smaller beams", d: "Secondary members between the main beams.", o: "Secondary beams" },
        { t: "Check", d: "Look in plan and 3D. Nothing should float.", o: "Frame checked" },
      ],
    },
  },
};

export const ELEMENTS = {
  autocad: [
    { k: "footing", n: "Footing", c: "#60a5fa", what: "A concrete block under a column or wall.", does: "Spreads the load into the soil.", extra: ["Steel inside", "Bottom bars in both directions and dowels for the column."], look: "Plan and section. Size from the footing schedule." },
    { k: "column", n: "Column", c: "#a78bfa", what: "A vertical concrete member.", does: "Carries load from the beams and slabs down to the footing.", extra: ["Steel inside", "Vertical bars and ties around them."], look: "Section, elevation and the column schedule." },
    { k: "beam", n: "Beam", c: "#22d3ee", what: "A horizontal member between columns.", does: "Carries the floor load to the columns.", extra: ["Steel inside", "Bottom bars, top bars at the supports and stirrups."], look: "Elevation, section and the beam schedule." },
    { k: "slab", n: "Slab", c: "#34d399", what: "A flat concrete floor or roof.", does: "Makes the floor and passes the load to beams and walls.", extra: ["Steel inside", "A bottom mat, top bars over supports, chairs."], look: "Floor plan with bar notes and slab sections." },
    { k: "wall", n: "Wall", c: "#facc15", what: "A vertical concrete plate.", does: "Carries load and resists side forces.", extra: ["Steel inside", "Two layers of bars (curtains), extra bars at openings."], look: "Wall elevation and sections." },
    { k: "bar", n: "Rebar", c: "#f97316", what: "A steel bar with ridges.", does: "Takes the pull (tension) that concrete cannot carry.", extra: ["Detail", "Size #3 to #11, hooks, bends, cover and laps."], look: "Bar marks, bar list and bend shapes." },
  ],
  tekla: [
    { k: "scolumn", n: "Column", c: "#60a5fa", what: "A vertical steel member.", does: "Carries load down to the foundation.", extra: ["Tekla", "Place with one point and a height. Usually a W shape."], look: "Marked C1, C2... on plans." },
    { k: "sbeam", n: "Beam", c: "#22d3ee", what: "A horizontal steel member.", does: "Carries the floor or roof to the columns.", extra: ["Tekla", "Place with start and end points. Check top of steel."], look: "Marked B1, B2... on plans." },
    { k: "brace", n: "Brace", c: "#f97316", what: "A diagonal member.", does: "Keeps the frame from swaying in wind.", extra: ["Tekla", "Centre lines meet at one work point."], look: "Shown in elevation with gusset plates." },
    { k: "plate", n: "Plate", c: "#94a3b8", what: "A flat steel plate.", does: "Makes tabs, gussets and stiffeners.", extra: ["Tekla", "Set thickness, size and holes."], look: "PL marks with thickness and size." },
    { k: "base", n: "Base plate", c: "#a78bfa", what: "A thick plate under a column.", does: "Spreads the column load into the concrete.", extra: ["Tekla", "Add anchor rods, nuts and washers."], look: "Anchor bolt plan and base detail." },
    { k: "bolt", n: "Bolt", c: "#facc15", what: "A threaded fastener.", does: "Joins steel parts together.", extra: ["Tekla", "Check type (A325), size, spacing and edge distance."], look: "Bolt symbols in the connection detail." },
    { k: "weld", n: "Weld", c: "#ef4444", what: "Metal melted to join two parts.", does: "Joins parts permanently.", extra: ["Tekla", "Set size and mark shop or field."], look: "Weld symbol on the drawing." },
  ],
};

Object.assign(LEARN, LEARN2);
Object.assign(ELEMENTS, ELEMENTS2);

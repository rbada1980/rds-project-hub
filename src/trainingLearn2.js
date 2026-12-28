// Beginner material for lessons 1-4 of the Precast, BIM and MEP courses, and their Elements cards.
const F = (title, who, steps, loop) => ({ title, who, steps: steps.map(([t, d, o]) => ({ t, d, o })), loop });
export const LEARN2 = {
  p1: {
    explain: [
      { h: "The big picture", t: "Precast concrete is made in a factory, not on site. Walls, floors, beams and columns are cast in forms, cured, trucked to site and lifted into place by crane. Factory work is faster and more even in quality." },
      { h: "What you will make", t: "Shop drawings for each piece (size, bars, embeds, lifting points) and an erection plan that shows where each piece goes." },
      { h: "Why accuracy matters", t: "Pieces are cast before the site is ready. A wrong hole or a missing plate cannot be fixed easily once concrete has set or the piece is on site." },
    ],
    words: [["Precast", "Concrete cast in a factory"], ["Piece mark", "The name of one piece, like W1"], ["Embed", "Steel cast into the concrete"], ["Erection", "Lifting and fixing pieces on site"], ["Shop drawing", "Drawing used to make one piece"], ["Release", "Cutting the strands once concrete is strong enough"], ["Camber", "Small upward bow after release"]],
    flow: F("Job flow: from design to site", [["Engineer", "designs", "#60a5fa"], ["You (detailer)", "details", "#a78bfa"], ["Plant", "casts", "#f59e0b"], ["Site crew", "erects", "#22c55e"]], [
      ["Receive documents", "Get the architect and engineer drawings and specs.", "Latest revision"], ["Plan the pieces", "Split the building into pieces that can be made, carried and lifted.", "Piece layout"], ["Draw the pieces", "One shop drawing per piece type: size, steel, embeds.", "Shop drawings"], ["Make the lists", "Bills of material for bars, plates and inserts.", "Bills"], ["Check", "You check first. Then your Team Leader checks.", "Comments fixed"], ["Cast and ship", "The plant casts, cures and loads the pieces.", "Tagged pieces"], ["Erect", "The crane sets the pieces. Joints and grout finish the work.", "Wall standing"]], "If the design changes, go back to Plan the pieces."),
  },
  p2: {
    explain: [
      { h: "Walls and floors", t: "Wall panels close the building. Hollow-core planks and double tees make floors and roofs. Both are usually prestressed for long spans." },
      { h: "Frame pieces", t: "Beams and columns form the frame. A corbel is a bracket on a column that a beam sits on. An L-beam has a ledge for planks." },
      { h: "Other pieces", t: "Stairs, landings and special shapes are cast the same way, each with its own mark." },
    ],
    words: [["Panel", "A flat wall piece"], ["Hollow-core", "Plank with round holes inside"], ["Double tee", "Piece with a flat top and two stems"], ["Corbel", "Bracket on a column"], ["Ledge", "Shelf on a beam that holds planks"], ["Bearing", "The length a piece rests on its support"]],
    flow: F("How pieces fit together", [["Footing", "carries all", "#60a5fa"], ["Columns", "stand up", "#f472b6"], ["Beams", "span between", "#f59e0b"], ["Floors", "rest on beams", "#22d3ee"]], [
      ["Footings", "Cast in place on site.", "Anchor bolts set"], ["Columns", "Set on the footings and fixed to anchor bolts.", "Plumb"], ["Beams", "Rest on the corbels with bearing pads.", "Bearing OK"], ["Floor pieces", "Planks or tees lie on the beams.", "Level"], ["Wall panels", "Hung on the frame with connections.", "Joint widths"], ["Topping", "A thin concrete layer ties the floor together.", "Floor done"]]),
  },
  p3: {
    explain: [
      { h: "Three views", t: "The plan shows where. The elevation shows the face. The section shows the layers inside." },
      { h: "Marks", t: "Every piece has a mark such as W1 for a wall or B3 for a beam. All drawings use the same mark, so you can find one piece on any sheet." },
      { h: "Read in order", t: "Start with the general notes, then the plan, then the piece drawing. Write your questions before you start." },
    ],
    words: [["Mark", "Name of a piece"], ["Grid", "Lines that locate columns"], ["Plan", "View from above"], ["Elevation", "View of the face"], ["Section", "A cut through the piece"], ["Detail", "A close-up of a joint or an embed"]],
    flow: F("How to read a precast drawing", [["You", "read", "#a78bfa"]], [
      ["General notes", "Cover, concrete strength, finishes.", "Write down the rules"], ["Erection plan", "Find the piece mark on the grid.", "Mark located"], ["Piece drawing", "Read size, openings and steel.", "Size noted"], ["Section and details", "Check layers, cover and connections.", "Details understood"], ["Questions", "List what is unclear.", "RFI sent"]]),
  },
  p4: {
    explain: [
      { h: "Concrete", t: "Precast uses strong concrete that gains strength quickly. Two numbers matter: the strength needed to lift or release, and the strength after 28 days." },
      { h: "Steel inside", t: "Strand is pulled tight before casting to prestress the piece. Mesh controls cracks. Rebar is added at openings and corners." },
      { h: "Cover and tolerance", t: "Cover is the concrete between steel and the face. Tolerances are the small errors allowed. Both come from the specs." },
    ],
    words: [["Strand", "Steel cable used for prestress"], ["Mesh", "Welded wire grid"], ["Cover", "Concrete over the steel"], ["Tolerance", "Allowed size error"], ["Release strength", "Strength needed before cutting strands"], ["Camber", "Small upward bow"]],
    flow: F("What is inside one piece", [["Form", "shapes", "#64748b"], ["Steel", "strengthens", "#f97316"], ["Concrete", "fills", "#7aa2ff"]], [
      ["Clean the form", "Oil and set the sides.", "Clean form"], ["Place steel", "Strand, mesh and bars with chairs for cover.", "Cover checked"], ["Place embeds", "Plates, inserts and blockouts.", "Embeds fixed"], ["Pour", "Fill and compact the concrete.", "Poured"], ["Cure", "Heat and time until strong enough.", "Strength test"], ["Strip", "Release the piece from the form.", "Piece ready"]]),
  },
  b1: {
    explain: [
      { h: "One model", t: "BIM (Building Information Modelling) means building one 3D model that also holds data: sizes, materials, cost and phase of every element." },
      { h: "Views come from the model", t: "Plans, sections and schedules are views of the same model. Change the model once and every view updates." },
      { h: "Why teams use it", t: "Architects, engineers and MEP teams all build their own models and check them together before site work starts." },
    ],
    words: [["BIM", "Building Information Modelling"], ["Model", "The 3D file with data"], ["Element", "One object, like a wall"], ["View", "A way of looking at the model"], ["Parameter", "A stored value, like height"], ["Discipline", "A team, such as structure or MEP"]],
    flow: F("BIM job flow", [["Each team", "models", "#f472b6"], ["BIM lead", "coordinates", "#22d3ee"]], [
      ["Set the standard", "Agree names, levels, grids and file locations.", "BIM plan"], ["Build models", "Each team builds its own model.", "Models shared"], ["Link models", "Bring the models together.", "Combined model"], ["Check clashes", "Find items that overlap.", "Clash list"], ["Fix and re-issue", "Owners fix their models.", "New version"], ["Hand over", "Deliver the final model and data.", "As-built"]], "If clashes remain, go back to Build models."),
  },
  b2: {
    explain: [
      { h: "Level of detail", t: "LOD says how much detail a model element has. LOD 100 is a simple mass. LOD 300 is exact size and place. LOD 400 is ready to fabricate." },
      { h: "Why it matters", t: "Asking for too little detail causes errors. Asking for too much wastes time. The BIM plan sets the LOD for each stage." },
      { h: "Common words", t: "Element, type, instance, family and parameter are used every day. Learn them before you learn the software." },
    ],
    words: [["LOD", "Level of Development"], ["Type", "A defined kind of element"], ["Instance", "One copy placed in the model"], ["Family", "A group of similar elements"], ["Parameter", "A named value"], ["BEP", "BIM Execution Plan"]],
    flow: F("How detail grows", [["Design", "adds detail", "#f472b6"]], [
      ["LOD 100", "Mass and area only.", "Concept"], ["LOD 200", "Approximate size and place.", "Design"], ["LOD 300", "Exact size, place and type.", "Coordination"], ["LOD 400", "Fabrication detail.", "Shop drawings"], ["LOD 500", "As-built, checked on site.", "Handover"]]),
  },
  b3: {
    explain: [
      { h: "Levels and grids", t: "Levels are floor heights. Grids are lines that locate columns and walls. Everything else is placed against them." },
      { h: "Views", t: "Plan, section, elevation and 3D views all come from the same model. A section marker creates a section view." },
      { h: "Order of work", t: "Set up levels, then grids, then place walls and floors. Never draw elements without a level." },
    ],
    words: [["Level", "A floor height line"], ["Grid", "A line that locates things"], ["Host", "Element that holds another, like a wall"], ["Constraint", "Rule that keeps an element in place"], ["Plan view", "View from above"], ["Section", "A cut view"]],
    flow: F("Start a model", [["You", "model", "#f472b6"]], [
      ["Open the template", "Use the company template.", "Template open"], ["Set levels", "Create each floor height.", "Levels named"], ["Set grids", "Draw grids and name them.", "Grids placed"], ["Place columns and walls", "Place against levels and grids.", "Frame ready"], ["Make views", "Add plans and sections.", "Views created"]]),
  },
  b4: {
    explain: [
      { h: "Family", t: "A family is a reusable object, such as a door. It has types (sizes) and parameters (values)." },
      { h: "Type and instance", t: "A type holds values that are the same for all copies. An instance holds values for one copy, like its mark." },
      { h: "Host", t: "Some families need a host. A door must sit in a wall. If the wall moves, the door moves with it." },
    ],
    words: [["Family", "A reusable object"], ["Type", "A size or version"], ["Instance", "One placed copy"], ["Host", "The element that holds another"], ["Parameter", "A named value"], ["Template", "Starting file for a new family"]],
    flow: F("Make a family", [["You", "build", "#f472b6"]], [
      ["Pick the template", "Choose the right family template.", "Template chosen"], ["Draw the shape", "Model the form with reference planes.", "Shape done"], ["Add parameters", "Width, height, material and mark.", "Parameters added"], ["Make types", "Create the sizes you need.", "Types made"], ["Test", "Load into a project and change the sizes.", "No errors"]]),
  },
  m1: {
    explain: [
      { h: "Four systems", t: "MEP means Mechanical, Electrical and Plumbing, usually with Fire protection. Mechanical moves air. Electrical brings power. Plumbing moves water. Fire protection stops fire." },
      { h: "Where they go", t: "Most run in the ceiling space above the rooms. Space is tight, so the trades must plan routes together." },
      { h: "What you will make", t: "Plans, sections, schedules and coordination drawings that show where every pipe, duct and cable goes." },
    ],
    words: [["MEP", "Mechanical, Electrical, Plumbing"], ["HVAC", "Heating, ventilation and air conditioning"], ["Duct", "Pipe for air"], ["Tray", "Metal tray that holds cables"], ["Riser", "Vertical pipe between floors"], ["Terminal", "Where the system ends, like a vent"]],
    flow: F("MEP job flow", [["Engineer", "designs", "#60a5fa"], ["You", "details", "#facc15"], ["Trades", "build", "#22c55e"]], [
      ["Receive design", "Get drawings, specs and equipment lists.", "Latest revision"], ["Read the systems", "Understand each system and its parts.", "Notes made"], ["Route the runs", "Draw routes with sizes.", "Routes drawn"], ["Coordinate", "Check with structure and other trades.", "Clashes fixed"], ["Issue drawings", "Send for approval and site use.", "Issued"], ["Test", "Pressure, air and electrical tests on site.", "Signed off"]]),
  },
  m2: {
    explain: [
      { h: "Reading symbols", t: "MEP drawings use symbols. A duct is a long box. A pipe is a line with a size. A tray is a ladder shape. A sprinkler is a small circle." },
      { h: "Legends", t: "Every sheet has a legend that explains its symbols. If a symbol is not in the legend, ask." },
      { h: "Colours", t: "Each system has its own colour, so you can tell them apart in 3D and in plan." },
    ],
    words: [["Legend", "List of symbols"], ["Schematic", "Diagram without exact positions"], ["CFM", "Air flow: cubic feet per minute"], ["GPM", "Water flow: gallons per minute"], ["Branch", "A smaller run off a main"], ["Insulation", "Wrap that stops heat loss or sweating"]],
    flow: F("Know the symbols", [["You", "learn", "#facc15"]], [
      ["Find the legend", "Open the legend sheet first.", "Legend read"], ["Match each system", "Duct, pipe, tray and sprinkler.", "Colours noted"], ["Follow one run", "Trace a run from source to end.", "Run understood"], ["Check sizes", "Read the size tag on each run.", "Sizes noted"]]),
  },
  m3: {
    explain: [
      { h: "Plans", t: "An MEP plan shows where each system runs, floor by floor. Each system is on its own layer." },
      { h: "Tags and notes", t: "Tags give sizes, flows and marks. Notes give rules, for example insulation and slope." },
      { h: "Schedules", t: "An equipment schedule lists each unit with its capacity. Check the plan against it." },
    ],
    words: [["Plan", "View from above"], ["Tag", "Label with size or mark"], ["Schedule", "Table of equipment"], ["Mark", "Name of a unit, like AHU-1"], ["Section", "A cut view"], ["Elevation", "Height of an item"]],
    flow: F("Read an MEP sheet", [["You", "read", "#facc15"]], [
      ["Title block", "Check the floor, scale and revision.", "Right sheet"], ["Legend", "Learn the symbols.", "Symbols known"], ["Plan", "Find the system routes.", "Routes noted"], ["Schedule", "Match equipment marks and capacities.", "Marks matched"], ["Notes", "Read the rules for the work.", "Notes read"]]),
  },
  m4: {
    explain: [
      { h: "Flow", t: "Air is measured in CFM and water in GPM. The size of a duct or pipe comes from the flow it must carry." },
      { h: "Speed", t: "If the speed is too high, it is noisy and loses pressure. If too low, the run is bigger than needed." },
      { h: "Use the tables", t: "Sizing tables or charts link flow to size. Always check that the answer matches the pipe or duct type you are using." },
    ],
    words: [["CFM", "Cubic feet per minute"], ["GPM", "Gallons per minute"], ["Velocity", "Speed of the flow"], ["Pressure loss", "Energy lost along the run"], ["Friction", "Drag against the wall"], ["Diameter", "Width across a round pipe"]],
    flow: F("Size a run", [["You", "size", "#facc15"]], [
      ["Find the flow", "Read it from the plan or schedule.", "Flow known"], ["Pick the speed", "Choose a speed inside the limit.", "Speed set"], ["Read the size", "Use the table or chart.", "Size found"], ["Check the loss", "Make sure the fan or pump can handle it.", "Loss OK"], ["Tag the run", "Write the size on the drawing.", "Tagged"]]),
  },
};

export const ELEMENTS2 = {
  precast: [
    { k: "pwall", n: "Wall panel", c: "#a78bfa", what: "A flat precast piece that closes the building.", does: "Forms the wall. Some panels carry load, some only hang on the frame.", extra: ["Detail", "Openings, reveals, embeds and lifting points."], look: "Elevation and section. Mark such as W1." },
    { k: "hcore", n: "Hollow-core slab", c: "#22d3ee", what: "A prestressed plank with round holes.", does: "Makes floors and roofs over long spans.", extra: ["Detail", "Depth, span and bearing length."], look: "Floor plan with plank marks." },
    { k: "ptee", n: "Double tee", c: "#34d399", what: "A wide flange with two stems.", does: "Spans long distances for floors and roofs.", extra: ["Detail", "Stem spacing and flange connections."], look: "Roof or floor plan." },
    { k: "beam", n: "Beam", c: "#60a5fa", what: "A horizontal frame piece, often with ledges.", does: "Carries floor pieces to the columns.", extra: ["Detail", "Ledge size and the ends."], look: "Elevation and section." },
    { k: "corbel", n: "Column and corbel", c: "#f472b6", what: "A tall piece with a bracket (corbel).", does: "Carries load down and supports beams.", extra: ["Detail", "Corbel size and base plate."], look: "Column drawing." },
    { k: "insert", n: "Insert", c: "#f97316", what: "A fitting cast into the concrete.", does: "Lets the crane lift the piece, or fix a part later.", extra: ["Detail", "Type, rating and edge distance."], look: "Hardware list and piece drawing." },
  ],
  bim: [
    { k: "model", n: "Model", c: "#f472b6", what: "The 3D file that holds every element and its data.", does: "Is the single source for views and schedules.", extra: ["Tip", "Change it once and every view updates."], look: "Open in the BIM software." },
    { k: "family", n: "Family", c: "#a78bfa", what: "A reusable object with types and parameters.", does: "Lets you place the same object many times.", extra: ["Tip", "Use parameters, not fixed sizes."], look: "Family editor." },
    { k: "sched", n: "Schedule", c: "#facc15", what: "A live table of elements.", does: "Counts and lists elements from the model.", extra: ["Tip", "If the table is wrong, the model is wrong."], look: "Schedule view." },
    { k: "clash", n: "Clash", c: "#ef4444", what: "Two elements in the same space.", does: "Shows problems before site work.", extra: ["Tip", "Give each clash an owner."], look: "Clash report." },
    { k: "ifc", n: "IFC file", c: "#22d3ee", what: "A neutral file any software can read.", does: "Shares the model between teams and tools.", extra: ["Tip", "Check the export settings."], look: "IFC viewer." },
  ],
  mep: [
    { k: "duct", n: "Duct", c: "#22d3ee", what: "A box or round pipe for air.", does: "Moves air from the unit to the rooms.", extra: ["Detail", "Size is width x height or diameter."], look: "Plan with size tags." },
    { k: "pipe", n: "Pipe", c: "#60a5fa", what: "A round pipe for water or waste.", does: "Brings water in and takes waste out.", extra: ["Detail", "Waste pipes need a slope."], look: "Plan, riser diagram." },
    { k: "tray", n: "Cable tray", c: "#facc15", what: "A metal tray for cables.", does: "Carries cables across the ceiling.", extra: ["Detail", "Leave room to pull cable."], look: "Electrical plan." },
    { k: "sprk", n: "Sprinkler", c: "#ef4444", what: "A head on a fire pipe.", does: "Sprays water when it gets hot.", extra: ["Detail", "Spacing and clearance below."], look: "Fire protection plan." },
    { k: "panel", n: "Panel", c: "#94a3b8", what: "The electrical board that feeds circuits.", does: "Splits power into circuits with breakers.", extra: ["Detail", "Capacity and breaker size."], look: "Single-line diagram." },
  ],
};

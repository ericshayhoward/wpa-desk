const fs = require("fs");
const { Packer } = require("docx");
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
const jobs = [
  ["WPA Desk Paper Edition - Year 1 - Student Packet.docx", require("./student.cjs").build()],
  ["WPA Desk Paper Edition - Year 1 - Instructor Packet.docx", require("./instructor.cjs").build()],
  ["WPA Desk Paper Edition - Year 1 - The Late Hire (handout).docx", require("./instructor.cjs").buildHandout()],
];
(async () => { for (const [name, d] of jobs) { fs.writeFileSync(`${OUT}/${name}`, await Packer.toBuffer(d)); console.log("wrote", name); } })();

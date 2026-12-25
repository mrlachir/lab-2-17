const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const protobuf = require('protobufjs');
const xml = require('xml-js');

async function main() {
  const root = await protobuf.load(path.join(__dirname, 'employee.proto'));
  const Employees = root.lookupType('Employees');
  const data = {
    employee: [
      { id: 1, name: 'Ada', salary: 12000 },
      { id: 2, name: 'Karim', salary: 9500 },
      { id: 3, name: 'Salma', salary: 11000 },
    ],
  };

  const problem = Employees.verify(data);
  if (problem) throw new Error(problem);

  const jsonText = JSON.stringify(data, null, 2);
  const xmlText = xml.js2xml({
    employees: {
      employee: data.employee.map(employee => ({
        id: { _text: employee.id },
        name: { _text: employee.name },
        salary: { _text: employee.salary },
      })),
    },
  }, { compact: true, spaces: 2 });
  const binary = Employees.encode(data).finish();

  fs.writeFileSync(path.join(__dirname, 'data.json'), jsonText);
  fs.writeFileSync(path.join(__dirname, 'data.xml'), xmlText);
  fs.writeFileSync(path.join(__dirname, 'data.bin'), binary);

  const fromJson = JSON.parse(jsonText);
  const xmlEmployees = xml.xml2js(xmlText, { compact: true }).employees.employee;
  const fromXml = {
    employee: xmlEmployees.map(employee => ({
      id: Number(employee.id._text),
      name: employee.name._text,
      salary: Number(employee.salary._text),
    })),
  };
  const fromProtobuf = Employees.toObject(Employees.decode(binary), { defaults: true });
  assert.deepEqual(fromJson, data);
  assert.deepEqual(fromXml, data);
  assert.deepEqual(fromProtobuf, data);

  const iterations = 10000;
  const start = performance.now();
  for (let i = 0; i < iterations; i++) Employees.encode(data).finish();
  const encoded = performance.now();
  for (let i = 0; i < iterations; i++) Employees.decode(binary);
  const decoded = performance.now();

  console.log('Round trips verified for JSON, XML and Protobuf.');
  console.log('JSON bytes:', Buffer.byteLength(jsonText));
  console.log('XML bytes:', Buffer.byteLength(xmlText));
  console.log('Protobuf bytes:', binary.length);
  console.log('Protobuf encode, ' + iterations + ' runs:', (encoded - start).toFixed(2), 'ms');
  console.log('Protobuf decode, ' + iterations + ' runs:', (decoded - encoded).toFixed(2), 'ms');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

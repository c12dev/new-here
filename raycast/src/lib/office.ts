/**
 * Offline Office Open XML starter documents (.docx, .xlsx, .pptx).
 * Direct TypeScript port of Sources/NewHereCore/OfficeDocument.swift:
 * fixed starter payloads in a stored ZIP container with zero dependencies.
 */

const RELATIONSHIP_NS =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const DRAWING_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
const PRESENTATION_NS =
  "http://schemas.openxmlformats.org/presentationml/2006/main";
const SPREADSHEET_NS =
  "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

interface PackagePart {
  name: string;
  contentType?: string;
  xml: string;
}

function xmlPart(name: string, type: string, xml: string): PackagePart {
  return {
    name,
    contentType: `application/vnd.openxmlformats-officedocument.${type}+xml`,
    xml,
  };
}

function relsPart(
  name: string,
  relationships: ReadonlyArray<readonly [string, string]>,
): PackagePart {
  const body = relationships
    .map(
      ([relType, target], index) =>
        `<Relationship Id="rId${index + 1}" Type="${RELATIONSHIP_NS}/${relType}" Target="${target}"/>`,
    )
    .join("");
  return {
    name,
    xml: `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${body}</Relationships>`,
  };
}

const EMPTY_SHAPE_TREE = `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
  <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
</p:spTree>`;

function buildThemeXml(): string {
  const colors: ReadonlyArray<readonly [string, string]> = [
    ["dk1", "000000"],
    ["lt1", "FFFFFF"],
    ["dk2", "243746"],
    ["lt2", "F3F5F7"],
    ["accent1", "2B66C9"],
    ["accent2", "218567"],
    ["accent3", "D67A32"],
    ["accent4", "8261BA"],
    ["accent5", "2A91A8"],
    ["accent6", "C55668"],
    ["hlink", "0563C1"],
    ["folHlink", "954F72"],
  ];
  const colorScheme = colors
    .map(([name, val]) => `<a:${name}><a:srgbClr val="${val}"/></a:${name}>`)
    .join("");
  const fill = `<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>`;
  const line = `<a:ln w="12700" cap="flat" cmpd="sng" algn="ctr">${fill}<a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>`;

  return `<a:theme xmlns:a="${DRAWING_NS}" name="New Here">
  <a:themeElements>
    <a:clrScheme name="New Here">${colorScheme}</a:clrScheme>
    <a:fontScheme name="New Here">
      <a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="New Here">
      <a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst>
      <a:lnStyleLst>${line.repeat(3)}</a:lnStyleLst>
      <a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst>
      <a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/>
</a:theme>`;
}

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) === 1 ? 0xedb88320 : 0);
    }
  }
  return ~crc >>> 0;
}

function createStoredZip(
  entries: ReadonlyArray<readonly [string, Buffer]>,
): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const [entryPath, content] of entries) {
    const name = Buffer.from(entryPath, "utf8");
    const checksum = crc32(content);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // Required version
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filenames
    localHeader.writeUInt16LE(0, 8); // Stored (uncompressed)
    localHeader.writeUInt16LE(0, 10); // DOS time
    localHeader.writeUInt16LE(0x0021, 12); // 1980-01-01 deterministic DOS date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(content.length, 18);
    localHeader.writeUInt32LE(content.length, 22);
    localHeader.writeUInt16LE(name.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, name, content);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x0021, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(content.length, 20);
    centralHeader.writeUInt32LE(content.length, 24);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt16LE(0, 30); // Extra
    centralHeader.writeUInt16LE(0, 32); // Comment
    centralHeader.writeUInt16LE(0, 34); // Disk
    centralHeader.writeUInt16LE(0, 36); // Internal attrs
    centralHeader.writeUInt32LE(0, 38); // External attrs
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, name);
    offset += localHeader.length + name.length + content.length;
  }

  const centralDirectory = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirectory.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDirectory, eocd]);
}

function buildPackage(main: string, parts: PackagePart[]): Buffer {
  const overrides = parts
    .filter((part) => part.contentType)
    .map(
      (part) =>
        `<Override PartName="/${part.name}" ContentType="${part.contentType}"/>`,
    )
    .join("");

  const typesXml = `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${overrides}
</Types>`;

  const rootRels = relsPart("_rels/.rels", [["officeDocument", main]]);
  const allParts: Array<readonly [string, string]> = [
    ["[Content_Types].xml", typesXml],
    [rootRels.name, rootRels.xml],
    ...parts.map((part) => [part.name, part.xml] as const),
  ];

  return createStoredZip(
    allParts.map(([name, xml]) => [
      name,
      Buffer.from(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${xml}`,
        "utf8",
      ),
    ]),
  );
}

let cachedWord: Buffer | undefined;
let cachedExcel: Buffer | undefined;
let cachedPowerPoint: Buffer | undefined;

export function getWordDocumentBuffer(): Buffer {
  if (!cachedWord) {
    cachedWord = buildPackage("word/document.xml", [
      xmlPart(
        "word/document.xml",
        "wordprocessingml.document.main",
        `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body><w:p/><w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body>
</w:document>`,
      ),
    ]);
  }
  return cachedWord;
}

export function getExcelWorkbookBuffer(): Buffer {
  if (!cachedExcel) {
    cachedExcel = buildPackage("xl/workbook.xml", [
      xmlPart(
        "xl/workbook.xml",
        "spreadsheetml.sheet.main",
        `<workbook xmlns="${SPREADSHEET_NS}" xmlns:r="${RELATIONSHIP_NS}">
  <bookViews><workbookView activeTab="0"/></bookViews>
  <sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
      ),
      xmlPart(
        "xl/worksheets/sheet1.xml",
        "spreadsheetml.worksheet",
        `<worksheet xmlns="${SPREADSHEET_NS}">
  <sheetViews><sheetView tabSelected="1" workbookViewId="0"><selection activeCell="A1" sqref="A1"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="15"/><sheetData/>
</worksheet>`,
      ),
      relsPart("xl/_rels/workbook.xml.rels", [
        ["worksheet", "worksheets/sheet1.xml"],
      ]),
    ]);
  }
  return cachedExcel;
}

export function getPowerPointPresentationBuffer(): Buffer {
  if (!cachedPowerPoint) {
    cachedPowerPoint = buildPackage("ppt/presentation.xml", [
      xmlPart(
        "ppt/presentation.xml",
        "presentationml.presentation.main",
        `<p:presentation xmlns:p="${PRESENTATION_NS}" xmlns:r="${RELATIONSHIP_NS}">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/>
  <p:defaultTextStyle/>
</p:presentation>`,
      ),
      relsPart("ppt/_rels/presentation.xml.rels", [
        ["slideMaster", "slideMasters/slideMaster1.xml"],
        ["slide", "slides/slide1.xml"],
        ["presProps", "presProps.xml"],
        ["theme", "theme/theme1.xml"],
      ]),
      xmlPart(
        "ppt/presProps.xml",
        "presentationml.presProps",
        `<p:presentationPr xmlns:p="${PRESENTATION_NS}"/>`,
      ),
      xmlPart(
        "ppt/slides/slide1.xml",
        "presentationml.slide",
        `<p:sld xmlns:p="${PRESENTATION_NS}" xmlns:a="${DRAWING_NS}">
  <p:cSld>${EMPTY_SHAPE_TREE}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`,
      ),
      relsPart("ppt/slides/_rels/slide1.xml.rels", [
        ["slideLayout", "../slideLayouts/slideLayout1.xml"],
      ]),
      xmlPart(
        "ppt/slideLayouts/slideLayout1.xml",
        "presentationml.slideLayout",
        `<p:sldLayout xmlns:p="${PRESENTATION_NS}" xmlns:a="${DRAWING_NS}" type="blank" preserve="1">
  <p:cSld name="Blank">${EMPTY_SHAPE_TREE}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`,
      ),
      relsPart("ppt/slideLayouts/_rels/slideLayout1.xml.rels", [
        ["slideMaster", "../slideMasters/slideMaster1.xml"],
      ]),
      xmlPart(
        "ppt/slideMasters/slideMaster1.xml",
        "presentationml.slideMaster",
        `<p:sldMaster xmlns:p="${PRESENTATION_NS}" xmlns:a="${DRAWING_NS}" xmlns:r="${RELATIONSHIP_NS}">
  <p:cSld>${EMPTY_SHAPE_TREE}</p:cSld>
  <p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
  <p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles>
</p:sldMaster>`,
      ),
      relsPart("ppt/slideMasters/_rels/slideMaster1.xml.rels", [
        ["slideLayout", "../slideLayouts/slideLayout1.xml"],
        ["theme", "../theme/theme1.xml"],
      ]),
      xmlPart("ppt/theme/theme1.xml", "theme", buildThemeXml()),
    ]);
  }
  return cachedPowerPoint;
}

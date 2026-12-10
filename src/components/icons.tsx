import { createElement, useId, type ComponentType, type ReactNode, type SVGProps } from "react";
import iconDrawings from "../assets/icons/ui.json";

/**
 * Foundry's UI icons: 24px line drawings kept as one SVG file each in src/assets/icons/ui. They
 * draw in the current text colour, so they follow the theme and every state's colour. Call sites
 * use them like components: `<Check size={16} weight="bold" />`.
 *
 * `npm run icons` collects the files into ui.json. The Worker renders these icons too, and its
 * bundler (wrangler) has no import.meta.glob, so this module imports the JSON instead.
 */
const drawings: Record<string, string> = iconDrawings;

/** Thin, light and bold change the line weight; fill fills the drawing's shape. */
export type IconWeight = "thin" | "light" | "regular" | "bold" | "fill";
export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  /** Width and height; a number is in pixels. */
  size?: number | string;
  weight?: IconWeight;
  /** The drawing's colour; it otherwise follows the text colour. */
  color?: string;
};
export type Icon = ComponentType<IconProps>;

/** Line weight in the 24px grid for each weight; the drawings are made at 1.8. */
const STROKE: Record<IconWeight, number> = {
  thin: 0.9,
  light: 1.3,
  regular: 1.8,
  bold: 2.3,
  fill: 1.8
};

/**
 * Filled states, by the drawing's top-level parts: `fill` parts fill with the colour and `cut`
 * parts (a check, a mark or a hole) cut through that fill, as on a solid icon. Icons not listed
 * draw as regular when asked to fill.
 */
const FILLED: Record<string, { fill: number[]; cut?: number[] }> = {
  Anchor: { fill: [0] },
  BookmarkSimple: { fill: [0] },
  ChatsCircle: { fill: [0] },
  CheckCircle: { fill: [0], cut: [1] },
  Heart: { fill: [0] },
  MapPin: { fill: [0], cut: [1] },
  Pause: { fill: [0, 1] },
  Play: { fill: [0] },
  Record: { fill: [0] },
  SealCheck: { fill: [0], cut: [1] },
  Sparkle: { fill: [0] },
  ShieldCheck: { fill: [0], cut: [1] },
  Star: { fill: [0] },
  Stop: { fill: [0] },
  WarningCircle: { fill: [0], cut: [1, 2] }
};

type Shape = { tag: string; attributes: Record<string, string>; children: Shape[] };
const TAG = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g;
const ATTRIBUTE = /([\w:-]+)="([^"]*)"/g;
/** The asset files are written by Foundry, so they are plain elements and attributes. */
function parse(markup: string): Shape {
  const root: Shape = { tag: "", attributes: {}, children: [] };
  const open = [root];
  for (const [, closing, tag, attributes, selfClosing] of markup.matchAll(TAG)) {
    if (closing) {
      open.pop();
      continue;
    }
    const shape: Shape = {
      tag,
      attributes: Object.fromEntries(
        [...attributes.matchAll(ATTRIBUTE)].map(([, name, value]) => [name, value])
      ),
      children: []
    };
    open[open.length - 1].children.push(shape);
    if (!selfClosing) open.push(shape);
  }
  return root.children[0];
}
const propName = (name: string) =>
  name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
function draw(shape: Shape, key: string | number, change: Record<string, string> = {}): ReactNode {
  const props: Record<string, string | number> = { key };
  for (const [name, value] of Object.entries({ ...shape.attributes, ...change }))
    if (name !== "xmlns") props[propName(name)] = value;
  return createElement(
    shape.tag,
    props,
    ...shape.children.map((child, index) => draw(child, index))
  );
}
/** A part drawn into a cut-out mask: what it draws becomes a hole. */
const cutOut = (shape: Shape) => ({
  stroke: shape.attributes.stroke === "none" ? "none" : "black",
  fill: shape.attributes.fill && shape.attributes.fill !== "none" ? "black" : "none"
});

function createIcon(name: string): Icon {
  const source = drawings[name];
  if (!source) throw new Error(`The ${name} icon has no drawing in src/assets/icons/ui.json.`);
  let shape: Shape | undefined;
  function IconDrawing({
    size = "1em",
    weight = "regular",
    color,
    style,
    children,
    ...rest
  }: IconProps) {
    const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    shape ??= parse(source);
    const root = shape.attributes,
      parts = shape.children;
    const filled = weight === "fill" ? FILLED[name] : undefined;
    let content: ReactNode = parts.map((part, index) => draw(part, index));
    if (filled) {
      const mask = `icon-cut-${id}`;
      const solid = parts.map((part, index) =>
        filled.fill.includes(index) ? draw(part, index, { fill: "currentColor" }) : null
      );
      content = (
        <>
          {filled.cut && (
            <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
              <rect width="24" height="24" fill="white" stroke="none" />
              {filled.cut.map(index => draw(parts[index], `cut-${index}`, cutOut(parts[index])))}
            </mask>
          )}
          <g mask={filled.cut ? `url(#${mask})` : undefined}>{solid}</g>
          {parts.map((part, index) =>
            filled.fill.includes(index) || filled.cut?.includes(index)
              ? null
              : draw(part, `rest-${index}`)
          )}
        </>
      );
    }
    const named = rest["aria-label"] !== undefined || rest["aria-labelledby"] !== undefined;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={root.viewBox}
        width={size}
        height={size}
        fill={root.fill}
        stroke={root.stroke}
        strokeWidth={root["stroke-width"] ? STROKE[weight] : undefined}
        strokeLinecap={root["stroke-linecap"] as SVGProps<SVGSVGElement>["strokeLinecap"]}
        strokeLinejoin={root["stroke-linejoin"] as SVGProps<SVGSVGElement>["strokeLinejoin"]}
        focusable="false"
        aria-hidden={named ? undefined : true}
        role={named ? "img" : undefined}
        style={color ? { color, ...style } : style}
        {...rest}
      >
        {children}
        {content}
      </svg>
    );
  }
  IconDrawing.displayName = name;
  return IconDrawing;
}

export const AddressBook = createIcon("AddressBook");
export const Anchor = createIcon("Anchor");
export const Archive = createIcon("Archive");
export const ArrowBendUpLeft = createIcon("ArrowBendUpLeft");
export const ArrowClockwise = createIcon("ArrowClockwise");
export const ArrowCounterClockwise = createIcon("ArrowCounterClockwise");
export const ArrowDown = createIcon("ArrowDown");
export const ArrowLeft = createIcon("ArrowLeft");
export const ArrowRight = createIcon("ArrowRight");
export const ArrowSquareIn = createIcon("ArrowSquareIn");
export const ArrowSquareOut = createIcon("ArrowSquareOut");
export const ArrowUp = createIcon("ArrowUp");
export const ArrowUpRight = createIcon("ArrowUpRight");
export const ArrowsClockwise = createIcon("ArrowsClockwise");
export const ArrowsIn = createIcon("ArrowsIn");
export const ArrowsOut = createIcon("ArrowsOut");
export const Bell = createIcon("Bell");
export const BellSlash = createIcon("BellSlash");
export const BookOpen = createIcon("BookOpen");
export const BookmarkSimple = createIcon("BookmarkSimple");
export const Books = createIcon("Books");
export const Briefcase = createIcon("Briefcase");
export const Browsers = createIcon("Browsers");
export const CalendarBlank = createIcon("CalendarBlank");
export const CaretDown = createIcon("CaretDown");
export const CaretLeft = createIcon("CaretLeft");
export const CaretRight = createIcon("CaretRight");
export const CaretUp = createIcon("CaretUp");
export const ChalkboardTeacher = createIcon("ChalkboardTeacher");
export const ChartBar = createIcon("ChartBar");
export const ChartBarHorizontal = createIcon("ChartBarHorizontal");
export const ChartLine = createIcon("ChartLine");
export const ChartLineUp = createIcon("ChartLineUp");
export const ChartPie = createIcon("ChartPie");
export const ChartScatter = createIcon("ChartScatter");
export const ChatCircle = createIcon("ChatCircle");
export const ChatsCircle = createIcon("ChatsCircle");
export const Check = createIcon("Check");
export const CheckCircle = createIcon("CheckCircle");
export const CheckSquare = createIcon("CheckSquare");
export const Checks = createIcon("Checks");
export const Circle = createIcon("Circle");
export const ClipboardText = createIcon("ClipboardText");
export const Clock = createIcon("Clock");
export const CloudArrowUp = createIcon("CloudArrowUp");
export const Code = createIcon("Code");
export const CodeBlock = createIcon("CodeBlock");
export const Compass = createIcon("Compass");
export const Copy = createIcon("Copy");
export const CreditCard = createIcon("CreditCard");
export const Cube = createIcon("Cube");
export const DotsSixVertical = createIcon("DotsSixVertical");
export const DotsThree = createIcon("DotsThree");
export const DownloadSimple = createIcon("DownloadSimple");
export const EnvelopeSimple = createIcon("EnvelopeSimple");
export const Exam = createIcon("Exam");
export const Eye = createIcon("Eye");
export const EyeSlash = createIcon("EyeSlash");
export const File = createIcon("File");
export const FileArchive = createIcon("FileArchive");
export const FileImage = createIcon("FileImage");
export const FileText = createIcon("FileText");
export const FilmSlate = createIcon("FilmSlate");
export const FilmStrip = createIcon("FilmStrip");
export const Fingerprint = createIcon("Fingerprint");
export const Flag = createIcon("Flag");
export const Flask = createIcon("Flask");
export const Folder = createIcon("Folder");
export const FolderOpen = createIcon("FolderOpen");
export const FolderSimple = createIcon("FolderSimple");
export const Funnel = createIcon("Funnel");
export const GameController = createIcon("GameController");
export const Gear = createIcon("Gear");
export const GearSix = createIcon("GearSix");
export const GitFork = createIcon("GitFork");
export const Globe = createIcon("Globe");
export const GraduationCap = createIcon("GraduationCap");
export const GridFour = createIcon("GridFour");
export const Hash = createIcon("Hash");
export const Heart = createIcon("Heart");
export const House = createIcon("House");
export const IdentificationCard = createIcon("IdentificationCard");
export const Image = createIcon("Image");
export const ImageSquare = createIcon("ImageSquare");
export const Kanban = createIcon("Kanban");
export const LinkBreak = createIcon("LinkBreak");
export const LinkSimple = createIcon("LinkSimple");
export const List = createIcon("List");
export const ListBullets = createIcon("ListBullets");
export const ListNumbers = createIcon("ListNumbers");
export const LockSimple = createIcon("LockSimple");
export const MagnifyingGlass = createIcon("MagnifyingGlass");
export const MagnifyingGlassMinus = createIcon("MagnifyingGlassMinus");
export const MagnifyingGlassPlus = createIcon("MagnifyingGlassPlus");
export const MapPin = createIcon("MapPin");
export const Megaphone = createIcon("Megaphone");
export const MegaphoneSimple = createIcon("MegaphoneSimple");
export const Microphone = createIcon("Microphone");
export const Minus = createIcon("Minus");
export const Monitor = createIcon("Monitor");
export const MonitorPlay = createIcon("MonitorPlay");
export const Notebook = createIcon("Notebook");
export const Package = createIcon("Package");
export const Paperclip = createIcon("Paperclip");
export const Pause = createIcon("Pause");
export const Pencil = createIcon("Pencil");
export const PencilSimple = createIcon("PencilSimple");
export const Phone = createIcon("Phone");
export const Play = createIcon("Play");
export const Plus = createIcon("Plus");
export const Pulse = createIcon("Pulse");
export const PushPin = createIcon("PushPin");
export const PushPinSlash = createIcon("PushPinSlash");
export const Question = createIcon("Question");
export const Quotes = createIcon("Quotes");
export const Record = createIcon("Record");
export const SealCheck = createIcon("SealCheck");
export const ShareNetwork = createIcon("ShareNetwork");
export const ShieldCheck = createIcon("ShieldCheck");
export const ShoppingBag = createIcon("ShoppingBag");
export const ShoppingCart = createIcon("ShoppingCart");
export const SidebarSimple = createIcon("SidebarSimple");
export const SignIn = createIcon("SignIn");
export const SignOut = createIcon("SignOut");
export const Signature = createIcon("Signature");
export const SlidersHorizontal = createIcon("SlidersHorizontal");
export const Smiley = createIcon("Smiley");
export const Sparkle = createIcon("Sparkle");
export const SquaresFour = createIcon("SquaresFour");
export const Stack = createIcon("Stack");
export const Star = createIcon("Star");
export const StarHalf = createIcon("StarHalf");
export const Stop = createIcon("Stop");
export const Storefront = createIcon("Storefront");
export const Sun = createIcon("Sun");
export const Tag = createIcon("Tag");
export const Terminal = createIcon("Terminal");
export const TextAlignLeft = createIcon("TextAlignLeft");
export const TextB = createIcon("TextB");
export const TextItalic = createIcon("TextItalic");
export const TextStrikethrough = createIcon("TextStrikethrough");
export const TextT = createIcon("TextT");
export const ThumbsUp = createIcon("ThumbsUp");
export const Trash = createIcon("Trash");
export const Tray = createIcon("Tray");
export const Trophy = createIcon("Trophy");
export const UserCircle = createIcon("UserCircle");
export const UserPlus = createIcon("UserPlus");
export const Users = createIcon("Users");
export const UsersThree = createIcon("UsersThree");
export const Wallet = createIcon("Wallet");
export const Warning = createIcon("Warning");
export const WarningCircle = createIcon("WarningCircle");
export const Waveform = createIcon("Waveform");
export const X = createIcon("X");

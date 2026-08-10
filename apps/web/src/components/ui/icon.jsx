import * as React from 'react';
import {
  BellIcon,
  BoxesIcon,
  BoxIcon,
  ChartBarIcon,
  ChartPieIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CircleCheckIcon,
  CopyIcon,
  CreditCardIcon,
  DashboardIcon,
  DownloadIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  HouseIcon,
  InfoIcon,
  LayersIcon,
  LoaderCircleIcon,
  LogoutIcon,
  MailIcon,
  MenuIcon,
  MinusIcon,
  MoveLeftIcon,
  MoveRightIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  SparklesIcon,
  TerminalIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  TriangleAlertIcon,
  UsersIcon,
  WalletIcon,
  XIcon,
  UploadIcon,
  LayoutGridIcon,
  TrashIcon,
} from '@animateicons/react/lucide';

// Static fallbacks from plain lucide-react — these icons aren't yet exported
// from @animateicons/react/lucide, so they render without hover animation.
import {
  Filter as FilterIcon,
  List as ListIcon,
  Pencil as PencilIcon,
  Image as ImageIcon,
  MoreHorizontal as MoreHorizontalIcon,
  Star as StarIcon,
  Target as TargetIcon,
  GripVertical as GripIcon,
  Smartphone as SmartphoneIcon,
  Lock as LockIcon,
  Layout as LayoutIcon,
  HelpCircle as HelpCircleIcon,
  Shield as ShieldIcon,
  Type as TypeIcon,
  Palette as PaletteIcon,
  AlignLeft as AlignLeftIcon,
  AlignCenter as AlignCenterIcon,
  AlignRight as AlignRightIcon,
  Globe as GlobeIcon,
  ArrowUpRight as ArrowUpRightIcon,
  Pin as PinIcon,
  MoreVertical as MoreVerticalIcon,
  Phone as PhoneIcon,
  StickyNote as StickyNoteIcon,
  MessageSquare as MessageSquareIcon,
  MapPin as MapPinIcon,
  User as UserIcon,
  Calendar as CalendarIcon,
  Camera as CameraIcon,
  ImageOff as ImageOffIcon,
  Undo2 as UndoIcon,
  Redo2 as RedoIcon,
  Facebook as FacebookIcon,
  Instagram as InstagramIcon,
  Youtube as YoutubeIcon,
  Twitter as TwitterIcon,
  Linkedin as LinkedinIcon,
  Maximize2 as MaximizeIcon,
  Minimize2 as MinimizeIcon,
  // Rich-text toolbar + EPIC 13 editor affordances.
  Bold as BoldIcon,
  Italic as ItalicIcon,
  Underline as UnderlineIcon,
  Strikethrough as StrikethroughIcon,
  ListOrdered as ListOrderedIcon,
  Quote as QuoteIcon,
  Link as LinkIcon,
  RemoveFormatting as RemoveFormattingIcon,
  Monitor as MonitorIcon,
  Tablet as TabletIcon,
  Bookmark as BookmarkIcon,
  LayoutTemplate as LayoutTemplateIcon,
  Columns3 as Columns3Icon,
  Wand2 as WandIcon,
  CheckCheck as CheckCheckIcon,
  CloudOff as CloudOffIcon,
} from 'lucide-react';

import { cn } from '@/lib/cn';

const Svg = React.forwardRef(({ size = 16, className, children, strokeWidth, ...rest }, ref) => (
  <svg
    ref={ref}
    className={cn('lc', className)}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    strokeWidth={strokeWidth}
    {...rest}
  >
    {children}
  </svg>
));
Svg.displayName = 'Svg';

const inlineIcon = (paths) =>
  React.forwardRef((p, ref) => (
    <Svg ref={ref} {...p}>
      {paths}
    </Svg>
  ));

const Receipt = inlineIcon(
  <>
    <path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 2V2z" />
    <path d="M16 8H8" />
    <path d="M16 12H8" />
    <path d="M13 16H8" />
  </>,
);
const FileIcon = inlineIcon(
  <>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </>,
);
const Bank = inlineIcon(
  <>
    <line x1="3" x2="21" y1="22" y2="22" />
    <line x1="6" x2="6" y1="18" y2="11" />
    <line x1="10" x2="10" y1="18" y2="11" />
    <line x1="14" x2="14" y1="18" y2="11" />
    <line x1="18" x2="18" y1="18" y2="11" />
    <polygon points="12 2 20 7 4 7" />
  </>,
);
const Banknote = inlineIcon(
  <>
    <rect width="20" height="12" x="2" y="6" rx="2" />
    <circle cx="12" cy="12" r="2" />
    <path d="M6 12h.01M18 12h.01" />
  </>,
);
const Sheet = inlineIcon(
  <>
    <path d="M15 3v18" />
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M9 3v18" />
  </>,
);
const Building = inlineIcon(
  <>
    <rect width="16" height="20" x="4" y="2" rx="2" />
    <path d="M9 22v-4h6v4" />
    <path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
  </>,
);
const Store = inlineIcon(
  <>
    <path d="M3 9v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9" />
    <path d="M3 9 4.5 4h15L21 9" />
    <path d="M3 9h18" />
    <path d="M9 21V12h6v9" />
  </>,
);
const Truck = inlineIcon(
  <>
    <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
    <path d="M15 18H9" />
    <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
    <circle cx="17" cy="18" r="2" />
    <circle cx="7" cy="18" r="2" />
  </>,
);
const Briefcase = inlineIcon(
  <>
    <path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    <rect width="20" height="14" x="2" y="6" rx="2" />
  </>,
);
const Tag = inlineIcon(
  <>
    <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2 2 0 0 0 2.828 0l7.172-7.172a2 2 0 0 0 0-2.828Z" />
    <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
  </>,
);
const Piggy = inlineIcon(
  <>
    <path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8.4 3.6 4 5 0 0 0 2 2 2h2c.6 0 1-.4 1-1 0 0 1 0 1-1 1.5 0 2.7-.9 3-2h1c.5 0 1-.5 1-1v-3c0-.5-.5-1-1-1h-1c-.3-.7-1.5-2-2-2" />
    <path d="M16 11h.01" />
  </>,
);
const MailOpen = inlineIcon(
  <>
    <path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0z" />
    <path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10" />
  </>,
);
const Refresh = inlineIcon(
  <>
    <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
    <path d="M8 16H3v5" />
  </>,
);
const Printer = inlineIcon(
  <>
    <path d="M6 18h-2a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" rx="1" />
    <path d="M6 9V3h12v6" />
  </>,
);
const AlertCircle = inlineIcon(
  <>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" x2="12" y1="8" y2="12" />
    <line x1="12" x2="12.01" y1="16" y2="16" />
  </>,
);
const Inbox = inlineIcon(
  <>
    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </>,
);
const Keyboard = inlineIcon(
  <>
    <path d="M10 8h.01M12 12h.01M14 8h.01M16 12h.01M18 8h.01M6 8h.01M7 16h10M8 12h.01" />
    <rect width="20" height="16" x="2" y="4" rx="2" />
  </>,
);
const HelpCircle = inlineIcon(
  <>
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" x2="12.01" y1="17" y2="17" />
  </>,
);
// Wrapped gift box — used by the free_gift discount type.
const Gift = inlineIcon(
  <>
    <rect width="20" height="14" x="2" y="7" rx="1" />
    <path d="M12 7v14" />
    <path d="M2 12h20" />
    <path d="M7.5 7a2.5 2.5 0 0 1 0-5C9 2 10 3 12 7c2-4 3-5 4.5-5a2.5 2.5 0 0 1 0 5" />
  </>,
);
const Google = React.forwardRef(({ size = 16, className }, ref) => (
  <svg ref={ref} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={className}>
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.75h3.57c2.08-1.92 3.28-4.74 3.28-8.07z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.75c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.12c-.22-.66-.35-1.36-.35-2.12s.13-1.46.35-2.12V7.04H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.96l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.04l3.66 2.84C6.71 7.27 9.14 5.38 12 5.38z"
    />
  </svg>
));
Google.displayName = 'Google';

export const I = {
  // animated (animateicons)
  dashboard: DashboardIcon,
  home: HouseIcon,
  sparkles: SparklesIcon,
  sparkle: SparklesIcon,
  cart: ShoppingCartIcon,
  users: UsersIcon,
  terminal: TerminalIcon,
  pkg: BoxIcon,
  boxes: BoxesIcon,
  // `dollar` alias for sign-of-money contexts. Uses the existing wallet/banknote
  // glyph — we don't ship a literal "$" icon and the wallet reads as currency.
  dollar: WalletIcon,
  wallet: WalletIcon,
  layers: LayersIcon,
  loader: LoaderCircleIcon,
  trend: TrendingUpIcon,
  trendDown: TrendingDownIcon,
  settings: SettingsIcon,
  menu: MenuIcon,
  search: SearchIcon,
  plus: PlusIcon,
  minus: MinusIcon,
  bell: BellIcon,
  chevDown: ChevronDownIcon,
  chevUp: ChevronUpIcon,
  chevLeft: ChevronLeftIcon,
  chevRight: ChevronRightIcon,
  arrowRight: MoveRightIcon,
  arrowLeft: MoveLeftIcon,
  x: XIcon,
  close: XIcon,
  check: CheckIcon,
  checkCircle: CircleCheckIcon,
  mail: MailIcon,
  info: InfoIcon,
  alertTri: TriangleAlertIcon,
  alert: TriangleAlertIcon,
  shieldCheck: ShieldCheckIcon,
  eye: EyeIcon,
  eyeOff: EyeOffIcon,
  copy: CopyIcon,
  download: DownloadIcon,
  send: SendIcon,
  play: PlayIcon,
  card: CreditCardIcon,
  pie: ChartPieIcon,
  bar: ChartBarIcon,
  logout: LogoutIcon,
  external: ExternalLinkIcon,
  maximize: MaximizeIcon,
  minimize: MinimizeIcon,
  // inline fallbacks
  receipt: Receipt,
  file: FileIcon,
  bank: Bank,
  banknote: Banknote,
  sheet: Sheet,
  building: Building,
  store: Store,
  truck: Truck,
  briefcase: Briefcase,
  tag: Tag,
  piggy: Piggy,
  mailOpen: MailOpen,
  refresh: Refresh,
  printer: Printer,
  alertCircle: AlertCircle,
  inbox: Inbox,
  keyboard: Keyboard,
  help: HelpCircle,
  google: Google,
  // toolbar / table actions
  filter: FilterIcon,
  upload: UploadIcon,
  list: ListIcon,
  layoutGrid: LayoutGridIcon,
  edit: PencilIcon,
  trash: TrashIcon,
  image: ImageIcon,
  imageIcon: ImageIcon,
  camera: CameraIcon,
  imageOff: ImageOffIcon,
  undo: UndoIcon,
  redo: RedoIcon,
  moveRight: MoveRightIcon,
  facebook: FacebookIcon,
  instagram: InstagramIcon,
  youtube: YoutubeIcon,
  twitter: TwitterIcon,
  linkedin: LinkedinIcon,
  moreHor: MoreHorizontalIcon,
  star: StarIcon,
  target: TargetIcon,
  grip: GripIcon,
  smartphone: SmartphoneIcon,
  lock: LockIcon,
  gift: Gift,
  layout: LayoutIcon,
  helpCircle: HelpCircleIcon,
  shield: ShieldIcon,
  type: TypeIcon,
  palette: PaletteIcon,
  alignLeft: AlignLeftIcon,
  alignCenter: AlignCenterIcon,
  alignRight: AlignRightIcon,
  globe: GlobeIcon,
  arrowUpRight: ArrowUpRightIcon,
  pin: PinIcon,
  moreV: MoreVerticalIcon,
  phone: PhoneIcon,
  note: StickyNoteIcon,
  message: MessageSquareIcon,
  mapPin: MapPinIcon,
  user: UserIcon,
  calendar: CalendarIcon,
  // Rich-text toolbar + EPIC 13 editor affordances.
  bold: BoldIcon,
  italic: ItalicIcon,
  underline: UnderlineIcon,
  strike: StrikethroughIcon,
  listOrdered: ListOrderedIcon,
  quote: QuoteIcon,
  link: LinkIcon,
  eraser: RemoveFormattingIcon,
  monitor: MonitorIcon,
  tablet: TabletIcon,
  bookmark: BookmarkIcon,
  template: LayoutTemplateIcon,
  columns: Columns3Icon,
  wand: WandIcon,
  saved: CheckCheckIcon,
  saveFailed: CloudOffIcon,
};

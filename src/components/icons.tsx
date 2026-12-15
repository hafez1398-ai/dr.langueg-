'use client';

import {
  Sprout, Compass, Rocket, Gem, Crown, Trophy, Users, Utensils, Home, Trees, Plane, Briefcase, HeartPulse, Target,
  Globe, MessagesSquare, LineChart, Microscope, Lightbulb, GraduationCap, Sparkles, BookOpen, Book, Languages,
  SpellCheck, Headphones, Mic, AudioLines, PenLine, Image as ImageIcon, Film as FilmIcon, Palette, Puzzle,
  Award, Flame, Star, Check, CheckCheck, Lock, Key, Shield, Settings, Bell, Search, Moon, Sun, Menu, X, ChevronLeft,
  ChevronRight, ChevronDown, ArrowLeft, ArrowRight, Play, Pause, Volume2, RotateCcw, Send, Plus, Minus, Trash2,
  Pencil, Save, Eye, EyeOff, LogOut, User, UserCheck, LayoutDashboard, Library, ClipboardList, BarChart3, TrendingUp,
  Clock, Calendar, Zap, Heart, Smile, Frown, Meh, Footprints, Hand, ShoppingBag, Hotel, Map, Code, Coffee,
  BookOpenCheck, Circle, CircleCheck, CircleX, Info, AlertTriangle, Loader2, Filter, Download, Upload, RefreshCw,
  ExternalLink, Copy, ListChecks, BrainCircuit, Bot, MessageCircle, Gauge, Layers, type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  sprout: Sprout, compass: Compass, rocket: Rocket, gem: Gem, crown: Crown, trophy: Trophy, users: Users, utensils: Utensils,
  home: Home, trees: Trees, plane: Plane, briefcase: Briefcase, 'heart-pulse': HeartPulse, target: Target, globe: Globe,
  'messages-square': MessagesSquare, 'line-chart': LineChart, microscope: Microscope, lightbulb: Lightbulb,
  'graduation-cap': GraduationCap, sparkles: Sparkles, 'book-open': BookOpen, book: Book, languages: Languages,
  'spell-check': SpellCheck, headphones: Headphones, mic: Mic, 'audio-lines': AudioLines, 'pen-line': PenLine,
  image: ImageIcon, film: FilmIcon, palette: Palette, puzzle: Puzzle, award: Award, flame: Flame, star: Star,
  check: Check, 'check-check': CheckCheck, lock: Lock, key: Key, shield: Shield, settings: Settings, bell: Bell,
  search: Search, menu: Menu, x: X, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight, 'chevron-down': ChevronDown,
  'arrow-left': ArrowLeft, 'arrow-right': ArrowRight, play: Play, pause: Pause, volume: Volume2, 'rotate-ccw': RotateCcw,
  send: Send, plus: Plus, minus: Minus, trash: Trash2, pencil: Pencil, save: Save, eye: Eye, 'eye-off': EyeOff,
  'log-out': LogOut, user: User, 'user-check': UserCheck, dashboard: LayoutDashboard, library: Library,
  'clipboard-list': ClipboardList, 'bar-chart': BarChart3, 'trending-up': TrendingUp, clock: Clock, calendar: Calendar,
  zap: Zap, heart: Heart, smile: Smile, frown: Frown, meh: Meh, footprints: Footprints, hand: Hand,
  'shopping-bag': ShoppingBag, hotel: Hotel, map: Map, code: Code, coffee: Coffee, 'book-open-check': BookOpenCheck,
  circle: Circle, 'circle-check': CircleCheck, 'circle-x': CircleX, info: Info, 'alert-triangle': AlertTriangle,
  loader: Loader2, filter: Filter, download: Download, upload: Upload, refresh: RefreshCw, 'external-link': ExternalLink,
  copy: Copy, 'list-checks': ListChecks, brain: BrainCircuit, bot: Bot, 'message-circle': MessageCircle, gauge: Gauge,
  layers: Layers,
};

export function DynIcon({ name, className = 'h-5 w-5', strokeWidth = 2 }: { name: string; className?: string; strokeWidth?: number }) {
  const Icon = ICONS[name] || Sparkles;
  return <Icon className={className} strokeWidth={strokeWidth} />;
}

export { ICONS };

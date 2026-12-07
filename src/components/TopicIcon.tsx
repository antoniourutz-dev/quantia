import { Archive, BookMarked, BookOpen, Briefcase, Building2, ClipboardList, Coins, Droplets, Equal, Eye, FileCheck, FileSignature, FileText, Files, Flame, Globe, HardHat, Headphones, HeartPulse, Inbox, Landmark, Languages, Laptop, Leaf, Library, ListChecks, ListOrdered, Map, Mic, Monitor, Network, Pill, RotateCcw, Scale, Shield, ShieldCheck, Stethoscope, UserRound, Users, Wallet, Wind, Wrench, Zap } from 'lucide-react';
import { resolveTopicIcon, type TopicIconKey } from '../lib/topicIcon';

const icons = {
  constitution:Scale, territory:Map, europe:Globe, institutions:Landmark, local:Building2,
  equality:Equal, digital:Laptop, language:Languages, employee:UserRound, privacy:ShieldCheck,
  safety:HardHat, screen:Monitor, firstAid:HeartPulse, transparency:Eye, expenses:Wallet,
  income:Coins, employment:Briefcase, access:ClipboardList, archive:Archive, registry:Inbox,
  records:Files, signature:FileSignature, citizens:Users, service:Headphones, writing:FileText,
  speaking:Mic, library:Library, legalSources:BookMarked, organization:Network, act:FileCheck,
  procedure:ListChecks, phases:ListOrdered, review:RotateCcw, liability:Shield,
  procurement:FileSignature, electricity:Zap, water:Droplets, climate:Wind, maintenance:Wrench,
  health:Stethoscope, medicine:Pill, fire:Flame, computer:Laptop, environment:Leaf, book:BookOpen,
} satisfies Record<TopicIconKey, typeof BookOpen>;

export default function TopicIcon({title}:{title:string}) {
  const key=resolveTopicIcon(title);
  const Icon=icons[key];
  return <span className="q-catalog-icon" data-topic-icon={key} aria-hidden="true"><Icon size={17} strokeWidth={1.8} aria-hidden="true"/></span>;
}

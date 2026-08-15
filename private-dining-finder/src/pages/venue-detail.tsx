import { useState } from 'react';
import { useRoute, useLocation } from 'wouter';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  Info,
  ExternalLink,
  MapPin,
  Building,
  Users,
  Footprints,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { STUB_VENUES } from '@/lib/stubs';

// ─── Trust helpers ────────────────────────────────────────────────────────────

function trustColor(level: string | null | undefined) {
  if (level === 'verified') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (level === 'likely') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-red-50 text-red-700 border-red-200 border-dashed';
}

function trustIcon(level: string | null | undefined) {
  if (level === 'verified') return <CheckCircle2 className="w-3.5 h-3.5" />;
  if (level === 'likely') return <Info className="w-3.5 h-3.5" />;
  return <AlertCircle className="w-3.5 h-3.5" />;
}

function trustLabel(level: string | null | undefined) {
  if (level === 'verified') return 'Verified';
  if (level === 'likely') return 'Likely';
  return 'Needs a call';
}

// ─── Venue Detail ─────────────────────────────────────────────────────────────

export function VenueDetail() {
  const [, params] = useRoute('/venues/:id');
  const venueId = params?.id ?? '';
  const [, setLocation] = useLocation();

  const searchParams = new URLSearchParams(window.location.search);
  const spaceId = searchParams.get('space');
  const sessionId = searchParams.get('session');

  const [inquiryOpen, setInquiryOpen] = useState(false);

  const venue = STUB_VENUES[venueId];

  const handleBack = () => {
    if (sessionId) setLocation(`/live/${sessionId}`);
    else setLocation('/results');
  };

  if (!venue) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-4">
        <p className="text-zinc-400 text-sm">Venue not found.</p>
        <Button variant="outline" onClick={handleBack}>Go back</Button>
      </div>
    );
  }

  const targetSpace = spaceId ? venue.spaces.find(s => s.id === spaceId) : null;
  const displayTrust = targetSpace ? targetSpace.trustLevel : venue.trustLevel;

  return (
    <div className="min-h-[100dvh] bg-[#F9FAFB] pb-24">

      {/* Sticky Header */}
      <header
        data-testid="venue-header"
        className="bg-white border-b border-zinc-100 sticky top-0 z-20"
      >
        <div className="max-w-3xl mx-auto px-5 py-4 space-y-3">
          {/* Back link */}
          <button
            data-testid="back-link"
            onClick={handleBack}
            className="flex items-center text-xs font-medium text-zinc-400 hover:text-zinc-700 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 mr-0.5" />
            {sessionId ? 'Back to live session' : 'Back to results'}
          </button>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h1 data-testid="venue-name" className="text-xl font-bold tracking-tight text-zinc-900">
                {venue.name}
              </h1>
              <p className="text-xs text-zinc-400 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {venue.address}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {venue.commuteChip && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-600">
                    <Footprints className="w-3 h-3" />
                    {venue.commuteChip}
                  </span>
                )}
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${trustColor(displayTrust)}`}>
                  {trustIcon(displayTrust)}
                  {trustLabel(displayTrust)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 shrink-0">
              {displayTrust !== 'verified' && (
                <Button
                  data-testid="button-call-to-verify"
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => sessionId && setLocation(`/live/${sessionId}`)}
                >
                  Call to verify
                </Button>
              )}

              <Popover open={inquiryOpen} onOpenChange={setInquiryOpen}>
                <PopoverTrigger asChild>
                  <Button
                    data-testid="button-request-hold"
                    size="sm"
                    className="text-xs bg-zinc-900 hover:bg-zinc-800 text-white"
                    onClick={() => setInquiryOpen(true)}
                  >
                    Request a hold
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-72 p-5 rounded-2xl shadow-lg" align="end">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-emerald-600 font-semibold text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      Inquiry prepared
                    </div>
                    <p className="text-xs text-zinc-500 leading-relaxed">
                      A written inquiry has been drafted for <strong>{venue.name}</strong>. Review it before sending — this is a hold request, not a confirmed reservation.
                    </p>
                    <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => setInquiryOpen(false)}>
                      Close
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 pt-6 space-y-4">

        {/* Closed warning */}
        {venue.isClosed && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Permanently closed{venue.closedDate ? ` — ${venue.closedDate}` : ''}
          </div>
        )}

        {/* Card wrapper */}
        <div className="bg-white rounded-2xl border border-zinc-100 shadow-[0_1px_6px_rgba(0,0,0,0.04)] overflow-hidden divide-y divide-zinc-50">

          {/* Fit */}
          <section data-testid="section-fit" className="p-6">
            <h2 className="text-sm font-semibold text-zinc-900 mb-4">Fit</h2>
            {venue.scoreReasons.length > 0 && (
              <ul className="space-y-2 mb-5">
                {venue.scoreReasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-zinc-600">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    {r}
                  </li>
                ))}
              </ul>
            )}
            {targetSpace && (
              <div className="bg-zinc-50 rounded-xl p-4 flex flex-wrap gap-5 items-center border border-zinc-100">
                <div className="flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="text-xs font-semibold text-zinc-800">{targetSpace.name}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="text-xs text-zinc-600">
                    {targetSpace.seated ? `${targetSpace.seated} seated` : ''}
                    {targetSpace.seated && targetSpace.standing ? ' · ' : ''}
                    {targetSpace.standing ? `${targetSpace.standing} standing` : ''}
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Rooms */}
          <section data-testid="section-rooms" className="p-6">
            <h2 className="text-sm font-semibold text-zinc-900 mb-4">Rooms</h2>
            {venue.spaces.some(s => s.selfContradicted) && (
              <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-3 py-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                This venue disagrees with itself on capacity. Needs a call.
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-400 font-medium">
                    <th className="pb-2">Name</th>
                    <th className="pb-2">Seated</th>
                    <th className="pb-2">Standing</th>
                    <th className="pb-2">Privacy</th>
                    <th className="pb-2 text-right">Trust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-50">
                  {venue.spaces.map(s => (
                    <tr key={s.id} className={s.id === spaceId ? 'bg-zinc-50/50' : ''}>
                      <td className="py-3 font-medium text-zinc-800">{s.name}</td>
                      <td className="py-3 text-zinc-500">
                        {s.seatedSources.length > 1 ? (
                          <span className="inline-flex items-center gap-1">
                            {s.seatedSources.join(' / ')}
                            <span className="text-[9px] bg-amber-100 text-amber-700 px-1 rounded">varies</span>
                          </span>
                        ) : s.seated ?? '—'}
                      </td>
                      <td className="py-3 text-zinc-500">{s.standing ?? '—'}</td>
                      <td className="py-3 text-zinc-500 capitalize">{s.privacy ?? '—'}</td>
                      <td className="py-3 text-right">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${trustColor(s.trustLevel)}`}>
                          {trustLabel(s.trustLevel)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Price */}
          <section data-testid="section-price" className="p-6">
            <h2 className="text-sm font-semibold text-zinc-900 mb-4">Price</h2>
            <div className="flex flex-wrap gap-6 items-start">
              <div>
                {venue.minSpend || venue.perPerson ? (
                  <>
                    <p className="text-xl font-semibold text-zinc-900">
                      {venue.minSpend ? `$${venue.minSpend.toLocaleString()} min spend` : ''}
                      {venue.perPerson ? `$${venue.perPerson.toLocaleString()}/person` : ''}
                    </p>
                    {venue.priceNotes && <p className="text-xs text-zinc-400 mt-1">{venue.priceNotes}</p>}
                  </>
                ) : (
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${trustColor('needs_call')}`}>
                    <AlertCircle className="w-3.5 h-3.5" />
                    Needs a call
                  </span>
                )}
                {venue.priceTrustLevel && (
                  <div className="mt-3">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${trustColor(venue.priceTrustLevel)}`}>
                      {trustIcon(venue.priceTrustLevel)}
                      Price: {trustLabel(venue.priceTrustLevel)}
                    </span>
                  </div>
                )}
              </div>

              {(venue.serviceChargePct != null || venue.taxPct != null) && (
                <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-100 text-xs space-y-2 min-w-[160px]">
                  <p className="font-medium text-zinc-700 mb-1">Load breakdown</p>
                  {venue.serviceChargePct != null && (
                    <div className="flex justify-between gap-4">
                      <span className="text-zinc-400">Service charge</span>
                      <span className="font-medium text-zinc-700">{venue.serviceChargePct}%</span>
                    </div>
                  )}
                  {venue.taxPct != null && (
                    <div className="flex justify-between gap-4">
                      <span className="text-zinc-400">Tax</span>
                      <span className="font-medium text-zinc-700">{venue.taxPct}%</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Logistics */}
          <section data-testid="section-logistics" className="p-6">
            <h2 className="text-sm font-semibold text-zinc-900 mb-4">Logistics</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-10">
              <div>
                <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest mb-1.5">Contact</p>
                <div className="space-y-1 text-xs">
                  {venue.eventsEmail
                    ? <a href={`mailto:${venue.eventsEmail}`} className="text-zinc-700 hover:text-zinc-900 underline underline-offset-2 block">{venue.eventsEmail}</a>
                    : null}
                  {venue.eventsPhone
                    ? <a href={`tel:${venue.eventsPhone}`} className="text-zinc-700 hover:text-zinc-900 underline underline-offset-2 block">{venue.eventsPhone}</a>
                    : null}
                  {!venue.eventsEmail && !venue.eventsPhone && <span className="text-zinc-400">Not published</span>}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest mb-1.5">Dietary</p>
                <p className="text-xs text-zinc-600">{venue.dietaryNotes ?? 'Not published'}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest mb-1.5">Menu</p>
                {venue.menuUrl
                  ? <a href={venue.menuUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-zinc-700 hover:text-zinc-900 underline underline-offset-2">
                      View menu <ExternalLink className="w-3 h-3" />
                    </a>
                  : <span className="text-xs text-zinc-400">Not available online</span>}
              </div>
            </div>
          </section>

          {/* Sources — collapsed by default */}
          <section data-testid="section-sources">
            <Accordion type="single" collapsible>
              <AccordionItem value="sources" className="border-none px-6">
                <AccordionTrigger className="py-5 text-xs font-medium text-zinc-400 hover:text-zinc-600 hover:no-underline">
                  Sources ({venue.sources.length})
                </AccordionTrigger>
                <AccordionContent className="pb-6">
                  <ul className="space-y-2">
                    {venue.sources.map((s, i) => (
                      <li key={i} className="flex items-center justify-between text-xs bg-zinc-50 rounded-lg px-3 py-2.5 border border-zinc-100">
                        <span className="font-medium text-zinc-700">{s.name}</span>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-zinc-400">{s.date}</span>
                          {s.url && (
                            <a href={s.url} target="_blank" rel="noreferrer" className="text-zinc-500 hover:text-zinc-800 flex items-center gap-0.5">
                              Link <ExternalLink className="w-3 h-3 ml-0.5" />
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </section>

        </div>
      </main>
    </div>
  );
}

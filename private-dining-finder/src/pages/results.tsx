import React, { useEffect } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, CheckCircle2, AlertCircle, Info, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

import { SearchResponse, RankedCandidate } from '@workspace/api-client-react';

const trustColor = (level: string) => {
  if (level === 'verified') return 'bg-green-100/50 text-green-700 border-green-200';
  if (level === 'likely') return 'bg-amber-100/50 text-amber-700 border-amber-200';
  return 'bg-red-50 text-red-700 border-red-200 border-dashed';
};

const trustIcon = (level: string) => {
  if (level === 'verified') return <CheckCircle2 className="w-3.5 h-3.5 mr-1" />;
  if (level === 'likely') return <Info className="w-3.5 h-3.5 mr-1" />;
  return <AlertCircle className="w-3.5 h-3.5 mr-1" />;
};

const trustLabel = (level: string) => {
  if (level === 'verified') return 'Verified';
  if (level === 'likely') return 'Likely';
  return 'Needs a call';
};

export function Results() {
  const [, setLocation] = useLocation();
  const [data, setData] = React.useState<SearchResponse | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem('pdf_search_results');
    if (stored) {
      try {
        setData(JSON.parse(stored));
      } catch (e) {
        // failed to parse
      }
    }
  }, []);

  if (!data) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center p-6 space-y-4">
        <p className="text-muted-foreground">No results — go back and search</p>
        <Button variant="outline" onClick={() => setLocation('/')}>Back to search</Button>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] pb-24">
      {/* Header */}
      <header className="bg-white border-b border-border/40 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <button 
            onClick={() => setLocation('/')}
            className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            Back
          </button>
          <div className="text-xs text-muted-foreground">
            Walking times · OpenRouteService
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-8 space-y-8">
        <div className="space-y-4">
          <AnimatePresence>
            {data.results.map((r, i) => (
              <motion.div
                key={r.venueId}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <ResultCard candidate={r} onClick={() => setLocation(`/venues/${r.venueId}?space=${r.spaceId || ''}`)} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {data.rejected && data.rejected.length > 0 && (
          <Accordion type="single" collapsible className="bg-white rounded-xl border border-border/40 px-4">
            <AccordionItem value="rejected" className="border-none">
              <AccordionTrigger className="text-sm font-medium text-muted-foreground hover:text-foreground hover:no-underline">
                {data.rejected.length} considered and ruled out
              </AccordionTrigger>
              <AccordionContent>
                <ul className="space-y-2 py-2">
                  {data.rejected.map((rej, i) => (
                    <li key={i} className="flex justify-between items-center text-sm">
                      <span className="font-medium text-foreground">{rej.name}</span>
                      <span className="text-muted-foreground">{rej.reason}</span>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </main>
    </div>
  );
}

export function ResultCard({ candidate, onClick }: { candidate: RankedCandidate, onClick: () => void }) {
  return (
    <Card 
      className={`group cursor-pointer hover:shadow-md transition-all border-border/50 ${candidate.selectedOnCall ? 'ring-2 ring-primary border-transparent' : ''}`}
      onClick={onClick}
    >
      <div className="p-5 flex items-start gap-5">
        <div className="text-3xl font-mono tracking-tighter text-muted-foreground/30 group-hover:text-primary/40 transition-colors pt-1">
          {candidate.rank.toString().padStart(2, '0')}
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-lg font-semibold text-foreground truncate">{candidate.venueName}</h3>
              <p className="text-sm text-muted-foreground">{candidate.place}</p>
            </div>
            {candidate.selectedOnCall && (
              <Badge variant="default" className="shrink-0 ml-2">Selected on call</Badge>
            )}
          </div>
          
          <div className="flex flex-wrap gap-2 pt-1">
            <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-secondary text-secondary-foreground">
              {candidate.commuteChip}
            </div>
            <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${trustColor(candidate.trustLevel)}`}>
              {trustIcon(candidate.trustLevel)}
              {trustLabel(candidate.trustLevel)}
            </div>
          </div>

          <p className="text-sm text-muted-foreground italic pt-1">
            {candidate.fitLine}
          </p>
        </div>
      </div>
    </Card>
  );
}
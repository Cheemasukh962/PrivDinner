import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Users, Navigation, Search, PhoneCall } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useGeocodeAddress, useSearchVenues, useStartIntakeCall } from '@workspace/api-client-react';

export function Home() {
  const [, setLocation] = useLocation();

  // Form State
  const [origin, setOrigin] = useState('');
  const [headcount, setHeadcount] = useState<number | ''>('');
  const [format, setFormat] = useState<'seated' | 'reception'>('seated');
  const [maxMinutes, setMaxMinutes] = useState<number | ''>(15);
  const [mode, setMode] = useState<'walk' | 'drive'>('walk');
  const [phone, setPhone] = useState('');

  // API hooks
  const geocode = useGeocodeAddress();
  const searchVenues = useSearchVenues();
  const startIntake = useStartIntakeCall();

  // Scenarios
  const scenarios = [
    { id: 'times-square-50', label: 'Times Square · 50 · 20 min' },
    { id: 'salesforce-30', label: 'Salesforce Tower · 30 · 15 min' },
    { id: 'waikiki-200', label: 'Waikiki reception · 200 · 15 min' },
    { id: 'expo-dinner-30', label: 'Expo dinner · 30 · 15 min walk' },
    { id: 'expo-afterparty-200', label: 'Expo afterparty · 200 · 15 min walk' }
  ];

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!origin || !headcount) return;

    searchVenues.mutate(
      {
        data: {
          origin,
          headcount: Number(headcount),
          format,
          maxMinutes: Number(maxMinutes) || 15,
          mode
        }
      },
      {
        onSuccess: (res) => {
          sessionStorage.setItem('pdf_search_results', JSON.stringify(res));
          setLocation('/results');
        }
      }
    );
  };

  const handleScenario = (id: string) => {
    searchVenues.mutate(
      {
        data: {
          origin: 'Scenario Default', // Stub
          headcount: 50,
          format: 'seated',
          maxMinutes: 15,
          mode: 'walk',
          scenario_id: id
        }
      },
      {
        onSuccess: (res) => {
          sessionStorage.setItem('pdf_search_results', JSON.stringify(res));
          setLocation('/results');
        }
      }
    );
  };

  const handleCall = () => {
    if (!phone) return;
    startIntake.mutate(
      {
        data: { phone }
      },
      {
        onSuccess: (res) => {
          setLocation(`/live/${res.sessionId}`);
        }
      }
    );
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center p-6 sm:p-12">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-lg space-y-10"
      >
        <div className="text-center space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Private Dining Finder
          </h1>
          <p className="text-muted-foreground text-sm">
            Research and recommend event spaces instantly.
          </p>
        </div>

        <form onSubmit={handleSearch} className="space-y-6 bg-card rounded-2xl p-6 sm:p-8 shadow-sm border border-border/60">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="origin">Starting from</Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="origin"
                  placeholder="Address or point of interest"
                  className="pl-9 h-11"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  data-testid="input-origin"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="headcount">Headcount</Label>
                <div className="relative">
                  <Users className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="headcount"
                    type="number"
                    min="1"
                    placeholder="e.g. 30"
                    className="pl-9 h-11"
                    value={headcount}
                    onChange={(e) => setHeadcount(e.target.value ? Number(e.target.value) : '')}
                    data-testid="input-headcount"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Format</Label>
                <div className="flex h-11 p-1 bg-secondary rounded-md border border-border/50">
                  <button
                    type="button"
                    onClick={() => setFormat('seated')}
                    className={`flex-1 rounded-sm text-sm font-medium transition-all ${format === 'seated' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Seated
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormat('reception')}
                    className={`flex-1 rounded-sm text-sm font-medium transition-all ${format === 'reception' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Reception
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Commute limit</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="Min"
                  className="w-24 h-11 text-center"
                  value={maxMinutes}
                  onChange={(e) => setMaxMinutes(e.target.value ? Number(e.target.value) : '')}
                />
                <div className="flex flex-1 h-11 p-1 bg-secondary rounded-md border border-border/50">
                  <button
                    type="button"
                    onClick={() => setMode('walk')}
                    className={`flex-1 rounded-sm text-sm font-medium transition-all ${mode === 'walk' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Walk
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('drive')}
                    className={`flex-1 rounded-sm text-sm font-medium transition-all ${mode === 'drive' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Drive
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-border/50">
            <Button
              type="submit"
              className="flex-1 h-12 rounded-xl text-base"
              disabled={!origin || !headcount || searchVenues.isPending}
              data-testid="button-search"
            >
              {searchVenues.isPending ? 'Searching...' : 'Find rooms'}
              <Search className="ml-2 h-4 w-4" />
            </Button>
            
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className="h-12 px-6 rounded-xl border-border/80 text-foreground bg-background hover:bg-secondary">
                  <PhoneCall className="mr-2 h-4 w-4" />
                  Call me instead
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-5 rounded-2xl" align="end">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <h4 className="font-medium text-foreground">Start AI Session</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      We'll call you to collect requirements and begin live research.
                    </p>
                  </div>
                  <div className="space-y-3">
                    <Input
                      placeholder="Phone number"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="h-11"
                    />
                    <Button 
                      className="w-full h-11" 
                      onClick={handleCall}
                      disabled={!phone || startIntake.isPending}
                    >
                      {startIntake.isPending ? 'Connecting...' : 'Call now'}
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </form>

        <div className="space-y-4">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider text-center">
            Or try a scenario
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {scenarios.map((s, i) => (
              <motion.button
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 + i * 0.05 }}
                key={s.id}
                onClick={() => handleScenario(s.id)}
                className="px-4 py-2 bg-white border border-border/50 rounded-full text-xs font-medium text-foreground shadow-2xs hover:border-primary/20 hover:shadow-sm transition-all"
                disabled={searchVenues.isPending}
              >
                {s.label}
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
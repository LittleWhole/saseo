"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowRight, LoaderCircle, Search } from "lucide-react";

import { useRouter } from "next/navigation";

interface SearchBarProps {
  initialQuery?: string;
  isSearching?: boolean;
}

export function SearchBar({ initialQuery = "", isSearching = false }: SearchBarProps) {
  const router = useRouter();

  return (
    <form
      action="/search"
      role="search"
      className="w-full"
      onSubmit={(event) => {
        event.preventDefault();
        const query = new FormData(event.currentTarget).get("q");
        if (typeof query === "string") router.push(`/search?q=${encodeURIComponent(query)}`);
      }}
    >
      <div className="flex w-full items-center gap-2 rounded-full border border-stone-700/70 bg-stone-950/80 p-1.5 shadow-[0_18px_55px_rgba(0,0,0,0.28)] ring-1 ring-white/5 backdrop-blur">
        <div className="relative min-w-0 flex-grow">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
          <Input
            type="text"
            placeholder="Search Korean, Hanja, Romaja, or English..."
            className="h-11 rounded-full border-0 bg-transparent pl-11 pr-4 text-base text-stone-100 placeholder:text-stone-500 focus-visible:ring-0 focus-visible:ring-offset-0"
            key={initialQuery}
            name="q"
            aria-label="Dictionary search"
            defaultValue={initialQuery}
            required
            maxLength={999}
            onFocus={() => router.prefetch("/search")}
          />
        </div>
        <Button
          type="submit"
          className="h-11 flex-shrink rounded-full bg-emerald-300 px-3 text-sm font-semibold text-stone-950 shadow-[0_10px_25px_rgba(110,231,183,0.22)] hover:bg-emerald-200"
          aria-busy={isSearching}
        >
          {isSearching ? (
            <>
              <LoaderCircle className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" />
              <span>Searching</span>
            </>
          ) : (
            <>
              <span>Search</span>
              <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

# Before / after rewrites

Load when stuck on a passage that feels wordy, passive, or marketing-flavored. Use the closest match as a pattern.

## Cut the filler

Before: *In the following section, we will basically describe how authentication actually works in the system.*

After: *How authentication works.*

## Replace the em-dash

Before: *The service validates the token — if invalid, it returns 401.*

After: *The service validates the token. On invalid tokens it returns 401.*

## Rhetorical heading

Before heading: *Why do we need caching?*

After heading: *Caching*

Opening sentence: *The database query takes 800 ms. Caching cuts that to under 20 ms.*

## Marketing adjective

Before: *A robust, scalable and performant logging solution.*

After: *Logging via stdout. Fluentd collects, Loki retains 14 days. Tested at 5000 events per second.*

## Passive bureaucracy

Before: *It should be noted that the configuration has to be adjusted by the administrator.*

After: *The administrator adjusts the configuration.*

## Stacked adjectives

Before: *A clean, simple, well-designed API.*

After: *The API has six endpoints. Each takes a single JSON body.*

## Self-reference

Before: *This document describes the new authentication flow.*

After: Drop the sentence. The reader already knows what document they opened.

## Vague verbs

Before: *The service handles user requests and manages session state.*

After: *The service validates JWTs and stores session state in Redis.*

## Hedged claim

Before: *This should help reduce latency in most cases.*

After: *P95 latency drops from 800 ms to 180 ms in load tests.* (Or: drop the sentence if no measurement exists.)

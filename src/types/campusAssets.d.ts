/**
 * Written by the `ucsd-campus-assets` plugin in vite.config.ts. For each file the campus needs: its bytes on the network,
 * its size as `fetch` hands it over, and its packed copy on the finished site.
 */
declare const __CAMPUS_ASSETS__: Record<string, { bytes: number; size: number; packed?: string; /** Only phones fetch it, or only the others. */ only?: 'phone' | 'computer' }>;

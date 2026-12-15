"use client";

import { AdminShell } from "@/components/Admin/AdminShell";
import { Building2, Globe, GraduationCap, HeartHandshake, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";

interface UniversitySummary {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  isActive: boolean;
  _count?: { units: number; users: number; donors: number; bloodRequests: number };
}

export default function AdminOverviewPage() {
  const router = useRouter();
  const [universities, setUniversities] = useState<UniversitySummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/universities", { cache: "no-store" })
      .then((res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.universities) setUniversities(data.universities);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  const totals = universities.reduce(
    (acc, u) => ({
      units: acc.units + (u._count?.units || 0),
      users: acc.users + (u._count?.users || 0),
      donors: acc.donors + (u._count?.donors || 0),
      requests: acc.requests + (u._count?.bloodRequests || 0),
    }),
    { units: 0, users: 0, donors: 0, requests: 0 },
  );

  return (
    <AdminShell
      title="Platform Overview"
      subtitle="Multi-university Badhon tenant summary"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/universities"
            className="rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 p-5 shadow-xs hover:border-rose-400 transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-dark-5 dark:text-dark-6">Universities</span>
              <GraduationCap className="size-4 text-rose-600" />
            </div>
            <p className="text-3xl font-black mt-2">{universities.length}</p>
            <p className="text-[11px] text-rose-600 font-semibold mt-1">Manage Universities →</p>
          </Link>

          <Link
            href="/units"
            className="rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 p-5 shadow-xs hover:border-rose-400 transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-dark-5 dark:text-dark-6">Total Units</span>
              <Building2 className="size-4 text-blue-600" />
            </div>
            <p className="text-3xl font-black mt-2">{totals.units}</p>
            <p className="text-[11px] text-blue-600 font-semibold mt-1">Manage Units →</p>
          </Link>

          <Link
            href="/users"
            className="rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 p-5 shadow-xs hover:border-rose-400 transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-dark-5 dark:text-dark-6">People &amp; Presidents</span>
              <Users className="size-4 text-emerald-600" />
            </div>
            <p className="text-3xl font-black mt-2">{totals.users}</p>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1">Manage Accounts →</p>
          </Link>

          <div className="rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-dark-5 dark:text-dark-6">Blood Requests</span>
              <HeartHandshake className="size-4 text-amber-600" />
            </div>
            <p className="text-3xl font-black mt-2">{totals.requests}</p>
            <p className="text-[11px] text-dark-5 dark:text-dark-6 mt-1">
              {totals.donors} registered donors
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-stroke dark:border-dark-3 flex items-center justify-between">
            <h2 className="text-sm font-black">Active Universities</h2>
            <Link href="/universities" className="text-xs font-bold text-rose-600 hover:underline">
              View All →
            </Link>
          </div>
          {loading ? (
            <p className="p-8 text-center text-xs text-dark-5">Loading...</p>
          ) : (
            <div className="divide-y divide-stroke dark:divide-dark-3">
              {universities.map((uni) => (
                <div
                  key={uni.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 text-[10px] font-black">
                        {uni.shortName}
                      </span>
                      <span className="font-bold">{uni.name}</span>
                    </div>
                    <p className="text-[11px] text-dark-5 dark:text-dark-6 font-mono flex items-center gap-1 mt-0.5">
                      <Globe className="size-3" />
                      <span>{uni.slug}.badhon.ml204.online</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-dark-5 dark:text-dark-6">
                      <strong>{uni._count?.units ?? 0}</strong> units •{" "}
                      <strong>{uni._count?.users ?? 0}</strong> members
                    </span>
                    <Link
                      href={`/units?universityId=${uni.id}`}
                      className="font-bold text-rose-600 hover:underline"
                    >
                      Units →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}

'use client';

import React from 'react';
import type {
  BranchHealthStatus,
  BranchScorecard,
} from '@/features/analytics/lib/analytics-api';

interface BranchScorecardPanelProps {
  scorecard: BranchScorecard;
}

export function getHealthBadgeStyle(status: BranchHealthStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'excellent':
      return {
        label: 'ممتاز',
        className: 'bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-200',
      };
    case 'warning':
      return {
        label: 'بحاجة للمتابعة',
        className: 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/70 dark:text-amber-200',
      };
    case 'critical':
      return {
        label: 'يحتاج تدخل',
        className: 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200',
      };
    default:
      return {
        label: 'لا توجد بيانات',
        className: 'bg-slate-100 text-[#64748B] dark:bg-slate-800 dark:text-slate-400',
      };
  }
}

export function BranchScorecardPanel({ scorecard }: BranchScorecardPanelProps) {
  const { kpis, departmentBreakdown, categoryBreakdown, stalledTickets } = scorecard;
  const healthBadge = getHealthBadgeStyle(kpis.healthStatus);

  const renderBenchmarkPill = () => {
    if (
      kpis.benchmarkDeltaPercent === null ||
      kpis.academyAvgResponseHours === null
    ) {
      return (
        <span className="text-[12px] text-[#64748B] dark:text-slate-400">
          لا تتوفر بيانات كافية للمقارنة المرجعية بعد
        </span>
      );
    }

    if (kpis.benchmarkDeltaPercent > 0) {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-200">
          أسرع بـ {kpis.benchmarkDeltaPercent}% من متوسط الأكاديمية ({kpis.academyAvgResponseHours}س)
        </span>
      );
    }

    if (kpis.benchmarkDeltaPercent < 0) {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200">
          أبطأ بـ {Math.abs(kpis.benchmarkDeltaPercent)}% من متوسط الأكاديمية ({kpis.academyAvgResponseHours}س)
        </span>
      );
    }

    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] text-[12px] font-semibold bg-slate-100 text-[#334155] dark:bg-slate-800 dark:text-slate-200">
        مطابق لمتوسط الأكاديمية ({kpis.academyAvgResponseHours}س)
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Branch KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-[#E2E8F0] dark:border-slate-700">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[12px] font-medium text-[#64748B] dark:text-slate-400">
              إجمالي الشكاوى
            </span>
            <span className={`px-2 py-0.5 rounded-[6px] text-[11px] font-semibold ${healthBadge.className}`}>
              {healthBadge.label}
            </span>
          </div>
          <div className="text-2xl font-bold text-[#0F2942] dark:text-white font-mono">
            {kpis.total}
          </div>
          <div className="text-[12px] text-[#64748B] dark:text-slate-400 mt-1.5">
            محلولة: {kpis.resolved} ({kpis.resolutionRate}%) • مرفوضة: {kpis.rejected} ({kpis.rejectionRate}%)
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-[#E2E8F0] dark:border-slate-700">
          <span className="block text-[12px] font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
            متأخرة (&gt;48 ساعة) والتزام SLA
          </span>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold font-mono ${
                kpis.overdueCount > 0
                  ? 'text-[#991B1B] dark:text-rose-300'
                  : 'text-[#065F46] dark:text-emerald-300'
              }`}
            >
              {kpis.overdueCount}
            </span>
            <span className="text-[12px] text-[#64748B] dark:text-slate-400">
              شكوى متأخرة
            </span>
          </div>
          <div className="text-[12px] text-[#64748B] dark:text-slate-400 mt-1.5">
            التزام SLA (48س):{' '}
            <span className="font-semibold text-[#0F172A] dark:text-slate-100">
              {kpis.slaComplianceRate !== null ? `${kpis.slaComplianceRate}%` : '—'}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-[#E2E8F0] dark:border-slate-700">
          <span className="block text-[12px] font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
            متوسط زمن استجابة الفرع
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#0F2942] dark:text-white font-mono">
              {kpis.avgResponseHours !== null ? kpis.avgResponseHours : '—'}
            </span>
            {kpis.avgResponseHours !== null && (
              <span className="text-[12px] font-medium text-[#64748B] dark:text-slate-400">
                ساعة
              </span>
            )}
          </div>
          <div className="mt-2">{renderBenchmarkPill()}</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0a192c] border border-[#E2E8F0] dark:border-slate-700">
          <span className="block text-[12px] font-medium text-[#64748B] dark:text-slate-400 mb-1.5">
            جودة الحل ورضا الطلاب
          </span>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold font-mono ${
                kpis.reopenRate >= 25
                  ? 'text-[#991B1B] dark:text-rose-300'
                  : kpis.reopenRate > 0
                    ? 'text-[#92400E] dark:text-amber-300'
                    : 'text-[#065F46] dark:text-emerald-300'
              }`}
            >
              {kpis.reopenRate}%
            </span>
            <span className="text-[12px] text-[#64748B] dark:text-slate-400">
              إعادة فتح
            </span>
          </div>
          <div className="text-[12px] text-[#64748B] dark:text-slate-400 mt-1.5">
            تقييم الطلاب:{' '}
            <span className="font-semibold text-[#0F172A] dark:text-slate-100">
              {kpis.averageStudentRating !== null
                ? `${kpis.averageStudentRating}/5 (${kpis.ratedTicketsCount})`
                : 'لا توجد تقييمات'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Department Breakdown Table */}
      <div className="rounded-xl bg-white dark:bg-[#0a192c] border border-[#E2E8F0] dark:border-slate-700 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between gap-2">
          <div>
            <h4 className="text-[14px] font-bold text-[#0F2942] dark:text-slate-100">
              تفكيك أداء الأقسام والإدارات داخل الفرع
            </h4>
            <p className="text-[12px] text-[#64748B] dark:text-slate-400">
              مرتبة حسب الأقسام الأكثر تأخراً لتحديد الاختناقات التشغيلية مباشرةً
            </p>
          </div>
          <span className="text-[12px] font-medium text-[#64748B] dark:text-slate-400">
            {departmentBreakdown.length} أقسام
          </span>
        </div>

        {departmentBreakdown.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-[#64748B] dark:text-slate-400">
            لا توجد أقسام مسجلة لهذا الفرع حالياً.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-[13px] border-collapse">
              <thead className="bg-[#0F2942] text-white">
                <tr>
                  <th scope="col" className="py-3 px-4 text-[12px] font-semibold whitespace-nowrap">
                    القسم / الإدارة
                  </th>
                  <th scope="col" className="py-3 px-3 text-center text-[12px] font-semibold whitespace-nowrap">
                    الإجمالي
                  </th>
                  <th scope="col" className="py-3 px-3 text-center text-[12px] font-semibold whitespace-nowrap">
                    تم الحل
                  </th>
                  <th scope="col" className="py-3 px-3 text-center text-[12px] font-semibold whitespace-nowrap">
                    قيد المعالجة
                  </th>
                  <th scope="col" className="py-3 px-3 text-center text-[12px] font-semibold whitespace-nowrap">
                    متأخرة (&gt;48س)
                  </th>
                  <th scope="col" className="py-3 px-3 text-center text-[12px] font-semibold whitespace-nowrap">
                    نسبة الإنجاز
                  </th>
                  <th scope="col" className="py-3 px-3 text-center text-[12px] font-semibold whitespace-nowrap">
                    متوسط الزمن
                  </th>
                  <th scope="col" className="py-3 px-3 text-center text-[12px] font-semibold whitespace-nowrap">
                    التزام SLA
                  </th>
                  <th scope="col" className="py-3 px-3 text-center text-[12px] font-semibold whitespace-nowrap">
                    إعادة الفتح
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 bg-white dark:bg-[#0a192c]">
                {departmentBreakdown.map((dept) => (
                  <tr
                    key={dept.departmentId}
                    className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-[#0F172A] dark:text-slate-100">
                        {dept.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">
                        {dept.code}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-semibold text-[#0F172A] dark:text-slate-200">
                      {dept.total}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-[#065F46] dark:text-emerald-300 font-semibold">
                      {dept.resolved}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-[#334155] dark:text-slate-300">
                      {dept.inProgress + dept.reopened}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {dept.overdueCount > 0 ? (
                        <span className="inline-flex px-2 py-0.5 rounded-[6px] text-[12px] font-semibold font-mono bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200">
                          {dept.overdueCount}
                        </span>
                      ) : (
                        <span className="font-mono text-[#64748B]">0</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-semibold text-[#0F2942] dark:text-slate-100">
                      {dept.total > 0 ? `${dept.resolutionRate}%` : '—'}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-[#334155] dark:text-slate-300">
                      {dept.avgResponseHours !== null ? `${dept.avgResponseHours}س` : '—'}
                    </td>
                    <td className="py-3 px-3 text-center font-mono">
                      {dept.slaComplianceRate !== null ? (
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[6px] text-[12px] font-semibold ${
                            dept.slaComplianceRate >= 85
                              ? 'bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-200'
                              : dept.slaComplianceRate >= 65
                                ? 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/70 dark:text-amber-200'
                                : 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200'
                          }`}
                        >
                          {dept.slaComplianceRate}%
                        </span>
                      ) : (
                        <span className="text-[#64748B]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-mono">
                      <span
                        className={
                          dept.reopenRate >= 25
                            ? 'font-semibold text-[#991B1B] dark:text-rose-300'
                            : dept.reopenRate > 0
                              ? 'font-semibold text-[#92400E] dark:text-amber-300'
                              : 'text-[#64748B]'
                        }
                      >
                        {dept.total > 0 ? `${dept.reopenRate}%` : '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. Two-Column Bottom: Categories in Branch + Oldest 5 Stalled Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Top Categories */}
        <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-[#0a192c] border border-[#E2E8F0] dark:border-slate-700 space-y-4">
          <div className="pb-3 border-b border-[#E2E8F0] dark:border-slate-700">
            <h4 className="text-[14px] font-bold text-[#0F2942] dark:text-slate-100">
              أكثر تصنيفات الشكاوى في هذا الفرع
            </h4>
            <p className="text-[12px] text-[#64748B] dark:text-slate-400">
              التوزيع النسبي لطبيعة الشكاوى الواردة للفرع
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <p className="text-[12px] text-[#64748B] text-center py-6">
              لا توجد شكاوى مسجلة في هذه الفترة الزمنية
            </p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#0F172A] dark:text-slate-100">
                      {cat.category}
                    </span>
                    <span className="text-[#64748B] dark:text-slate-400 font-mono">
                      {cat.count} ({cat.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0F2942] dark:bg-[#B4975A] transition-all"
                      style={{ width: `${cat.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Stalled / Oldest 5 Active Complaints */}
        <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-[#0a192c] border border-[#E2E8F0] dark:border-slate-700 space-y-4">
          <div className="pb-3 border-b border-[#E2E8F0] dark:border-slate-700 flex items-center justify-between gap-2">
            <div>
              <h4 className="text-[14px] font-bold text-[#0F2942] dark:text-slate-100">
                الشكاوى المتعثرة حالياً (أقدم 5 شكاوى مفتوحة)
              </h4>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                قائمة المتابعة الفورية لعميد الفرع والإدارة العليا
              </p>
            </div>
            <span className="text-[12px] font-medium text-[#64748B] dark:text-slate-400">
              {stalledTickets.length} حالات
            </span>
          </div>

          {stalledTickets.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#065F46] dark:text-emerald-300 font-medium">
              لا توجد شكاوى مفتوحة أو متأخرة حالياً في هذا الفرع.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {stalledTickets.map((t) => (
                <div
                  key={t._id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-semibold text-[#0F2942] dark:text-slate-100">
                        #{t.ticketNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-[6px] text-[11px] font-semibold ${
                          t.isOverdue
                            ? 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-950/70 dark:text-rose-200'
                            : 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/70 dark:text-amber-200'
                        }`}
                      >
                        {t.isOverdue ? 'متأخرة >48س' : t.status}
                      </span>
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {t.departmentName} • {t.priority}
                      </span>
                    </div>
                    <p className="text-[13px] font-medium text-[#0F172A] dark:text-slate-200 truncate mt-1">
                      {t.subject}
                    </p>
                  </div>

                  <div className="shrink-0 text-left sm:text-left">
                    <div
                      className={`text-[12px] font-mono font-semibold ${
                        t.isOverdue
                          ? 'text-[#991B1B] dark:text-rose-300'
                          : 'text-[#334155] dark:text-slate-300'
                      }`}
                    >
                      منذ {t.elapsedHours} ساعة
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {new Date(t.createdAt).toLocaleDateString('ar-EG')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

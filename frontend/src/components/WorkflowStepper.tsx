import React from 'react';
import { Check } from 'lucide-react';
import type { IncidentStatus } from '../types';
import { STATUS_META, WORKFLOW_STEPS } from '../utils';

export const WorkflowStepper: React.FC<{ status: IncidentStatus }> = ({ status }) => {
  const activeStep = STATUS_META[status].stepIndex;
  const isClosed = status === 'CLOSED';

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex min-w-[460px] items-center">
        {WORKFLOW_STEPS.map((label, idx) => {
          const completed = isClosed || idx < activeStep;
          const current = !isClosed && idx === activeStep;
          return (
            <React.Fragment key={label}>
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                    completed
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : current
                      ? 'border-red-600 bg-red-600 text-white ring-4 ring-red-100'
                      : 'border-slate-300 bg-white text-slate-400'
                  }`}
                >
                  {completed ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : idx + 1}
                </div>
                <span
                  className={`mt-1.5 text-[10px] font-semibold whitespace-nowrap ${
                    completed ? 'text-emerald-700' : current ? 'text-red-700' : 'text-slate-400'
                  }`}
                >
                  {label}
                </span>
              </div>
              {idx < WORKFLOW_STEPS.length - 1 && (
                <div
                  className={`mx-1.5 mb-4 h-0.5 flex-1 rounded ${
                    isClosed || idx < activeStep ? 'bg-emerald-500' : 'bg-slate-200'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

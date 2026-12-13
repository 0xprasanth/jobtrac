import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/ui/states'

export function Analytics() {
  return (
    <>
      <PageHeader title="Analytics" />
      <div className="rounded-xl border bg-card">
        <EmptyState
          title="No application history yet"
          action={
            <a className="font-medium text-primary hover:underline" href="#applications">
              View applications
            </a>
          }
          art={
            <svg aria-hidden className="h-32 w-56" viewBox="0 0 224 128">
              <path
                fill="#80d6ae"
                d="M10 34C60 34 65 9 112 9S160 45 214 45V76C160 76 159 40 112 40S60 65 10 65Z"
              />
              <path
                fill="#f1c783"
                d="M10 65C58 65 76 62 112 62S175 76 214 76V93C175 93 150 79 112 79S58 82 10 82Z"
              />
              <path
                fill="#b4b4e7"
                d="M10 82C60 82 65 97 112 97S164 30 214 30V8C164 8 159 75 112 75S60 60 10 60Z"
                transform="translate(0 22)"
                opacity=".8"
              />
              <path
                fill="currentColor"
                d="M7 34h6v70H7zM109 9h6v31h-6zM109 62h6v17h-6zM109 97h6v22h-6zM211 30h6v63h-6z"
              />
            </svg>
          }
        >
          This view will show how your applications move from one interview stage to the next.
        </EmptyState>
      </div>
    </>
  )
}

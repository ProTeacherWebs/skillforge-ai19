import Link from "next/link";
import { ArrowLeft, Wrench } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="max-w-md w-full">
        <CardHeader>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-subtle text-ink-primary">
            <Wrench className="h-5 w-5" />
          </div>
          <CardTitle className="mt-2">Раздел ещё в разработке или не найден</CardTitle>
          <CardDescription>
            Проверьте адрес страницы или вернитесь на главную, чтобы открыть доступные
            разделы тренажёра.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Вернуться на главную</span>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

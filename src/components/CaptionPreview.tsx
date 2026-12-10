"use client";

export default function CaptionPreview({
    content
}: {
    content: string;
}) {

    const parts = content.split(
        /(https?:\/\/[^\s<>"']+)/gi
    );

    return (
        <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">

            {parts.map((part, index) => {

                if (/^https?:\/\//i.test(part)) {

                    try {

                        const url = new URL(part);

                        if (
                            url.protocol !== "https:" ||
                            url.username ||
                            url.password
                        ) {
                            return (
                                <span key={index}>{part}</span>
                            );
                        }

                        return (
                            <a
                                key={index}
                                href={url.toString()}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 underline break-all hover:text-blue-800"
                            >
                                {part}
                            </a>
                        );

                    } catch {

                        return (
                            <span key={index}>{part}</span>
                        );
                    }
                }

                return (
                    <span key={index}>{part}</span>
                );

            })}

        </div>
    );
}
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
	"inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,opacity,transform] duration-150 ease-ui outline-none active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 aria-pressed:bg-muted aria-pressed:text-foreground data-[variant=default]:aria-pressed:bg-primary data-[variant=default]:aria-pressed:text-primary-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)] hover:bg-primary/90 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.14)]",
				destructive:
					"bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/85 dark:focus-visible:ring-destructive/40",
				outline:
					"border border-input bg-card shadow-[0_1px_2px_rgb(0_0_0/0.05)] hover:bg-muted hover:text-foreground dark:bg-muted/60 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] dark:hover:bg-muted",
				secondary: "bg-secondary text-foreground hover:bg-secondary/80",
				ghost: "hover:bg-muted hover:text-foreground",
				link: "text-primary underline-offset-4 hover:underline active:scale-100",
			},
			size: {
				default: "h-9 px-4 py-2 has-[>svg]:px-3",
				xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3.5",
				sm: "h-8 gap-1.5 rounded-lg px-3 has-[>svg]:px-2.5",
				lg: "h-10 rounded-lg px-5 has-[>svg]:px-4",
				icon: "size-9",
				"icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
				"icon-sm": "size-8 rounded-lg",
				"icon-lg": "size-10 rounded-lg",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

function Button({
	className,
	variant = "default",
	size = "default",
	...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
	return (
		<ButtonPrimitive
			data-slot="button"
			data-variant={variant}
			data-size={size}
			className={(state) =>
				cn(
					buttonVariants({ variant, size }),
					typeof className === "function" ? className(state) : className,
				)
			}
			{...props}
		/>
	);
}

export { Button, buttonVariants };

import { Download, Ellipsis, Keyboard, LogIn, LogOut, Moon, Settings2, Sun } from "lucide-react";
import { Button } from "./ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuTrigger,
} from "./ui/dropdown-menu";

export function AppMenu({
	light,
	toggleTheme,
	showShortcuts,
	showPreferences,
	installApp,
	user,
	canSignIn,
	signIn,
	signOut,
}: {
	light: boolean;
	toggleTheme: () => void;
	showShortcuts: () => void;
	showPreferences: () => void;
	installApp?: () => void;
	user: { name: string } | null | undefined;
	canSignIn: boolean;
	signIn: () => void;
	signOut: () => void;
}) {
	const initial = user?.name.trim().charAt(0).toUpperCase();
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						variant="ghost"
						size="icon-sm"
						className="size-9 rounded-full data-popup-open:bg-accent"
						aria-label={user ? `Account and settings for ${user.name}` : "Settings"}
					/>
				}
			>
				{initial ? (
					<span className="grid size-7 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
						{initial}
					</span>
				) : (
					<Ellipsis />
				)}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" sideOffset={8} className="w-56">
				{user && (
					<>
						<DropdownMenuGroup>
							<DropdownMenuLabel className="font-normal">
								Signed in as
								<span className="block truncate text-sm font-medium text-foreground">
									{user.name}
								</span>
							</DropdownMenuLabel>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
					</>
				)}
				<DropdownMenuGroup>
					<DropdownMenuItem onClick={toggleTheme}>
						{light ? <Moon /> : <Sun />}
						{light ? "Dark theme" : "Light theme"}
					</DropdownMenuItem>
					<DropdownMenuItem onClick={showPreferences}>
						<Settings2 />
						Preferences
						<DropdownMenuShortcut>,</DropdownMenuShortcut>
					</DropdownMenuItem>
					<DropdownMenuItem onClick={showShortcuts}>
						<Keyboard />
						Keyboard shortcuts
						<DropdownMenuShortcut>?</DropdownMenuShortcut>
					</DropdownMenuItem>
					{installApp && (
						<DropdownMenuItem onClick={installApp}>
							<Download />
							Install app
						</DropdownMenuItem>
					)}
				</DropdownMenuGroup>
				{(user || canSignIn) && <DropdownMenuSeparator />}
				{user ? (
					<DropdownMenuItem onClick={signOut}>
						<LogOut />
						Sign out
					</DropdownMenuItem>
				) : (
					canSignIn && (
						<DropdownMenuItem onClick={signIn}>
							<LogIn />
							Sign in with SSO
						</DropdownMenuItem>
					)
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
    console.log('Simple extension is now active!');
    
    // Register a simple command
    let disposable = vscode.commands.registerCommand('simple-test.hello', () => {
        vscode.window.showInformationMessage('Hello from simple extension!');
    });
    
    context.subscriptions.push(disposable);
    console.log('Simple command registered!');
}

export function deactivate() {}

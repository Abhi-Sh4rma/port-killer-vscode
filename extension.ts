import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { killPortOnPort } from './killPort';

export function activate(context: vscode.ExtensionContext) {
  console.log('Port Killer extension is now active!');
  
  // Manual port killing command
  let killPortDisposable = vscode.commands.registerCommand('port-killer.killPort', async () => {
    const port = await vscode.window.showInputBox({
      placeHolder: 'Enter the port number to kill',
      prompt: 'Example: 3000',
      validateInput: (value) => {
        if (!value) return 'Port number is required';
        const portNum = parseInt(value, 10);
        if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
          return 'Please enter a valid port number (1-65535)';
        }
        return null;
      }
    });

    if (port) {
      await killPortWithConfirmation(parseInt(port, 10));
    }
  });

  // Auto-detect port command
  let autoDetectDisposable = vscode.commands.registerCommand('port-killer.autoDetect', async () => {
    const detectedPort = await detectPortFromProject();
    
    if (detectedPort) {
      const shouldKill = await vscode.window.showInformationMessage(
        `Detected port ${detectedPort} from your project. Do you want to kill the process on this port?`,
        'Yes', 'No'
      );
      
      if (shouldKill === 'Yes') {
        await killPortWithConfirmation(detectedPort);
      }
    } else {
      vscode.window.showWarningMessage('Could not auto-detect a port from your project files.');
    }
  });

  context.subscriptions.push(killPortDisposable, autoDetectDisposable);
  console.log('Commands registered successfully!');
}

async function killPortWithConfirmation(port: number): Promise<void> {
  try {
    const result = await killPortOnPort(port);
    vscode.window.showInformationMessage(result);
  } catch (error) {
    vscode.window.showErrorMessage(`Failed to kill port ${port}: ${error}`);
  }
}

async function detectPortFromProject(): Promise<number | null> {
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  if (!workspaceFolder) return null;

  const workspacePath = workspaceFolder.uri.fsPath;
  
  // Check common files for port numbers
  const filesToCheck = [
    '.env',
    'package.json',
    'manage.py',
    'docker-compose.yml',
    'docker-compose.yaml',
    '.env.local',
    '.env.development'
  ];

  for (const fileName of filesToCheck) {
    const filePath = path.join(workspacePath, fileName);
    if (fs.existsSync(filePath)) {
      const port = await extractPortFromFile(filePath);
      if (port) return port;
    }
  }

  return null;
}

async function extractPortFromFile(filePath: string): Promise<number | null> {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const fileName = path.basename(filePath);

    // Different patterns for different file types
    const patterns = [
      // .env files: PORT=3000, SERVER_PORT=8080, etc.
      /(?:PORT|SERVER_PORT|APP_PORT|NODE_PORT)\s*=\s*(\d+)/i,
      // package.json: "start": "node server.js --port 3000"
      /--port\s+(\d+)/i,
      // manage.py: runserver 0.0.0.0:8000
      /runserver\s+[\d.]+:(\d+)/i,
      // docker-compose: "3000:3000" or ports: - "8080:80"
      /"(\d+):\d+"/i,
      // General port patterns
      /:(\d{4,5})/g
    ];

    for (const pattern of patterns) {
      const matches = content.match(pattern);
      if (matches && matches[1]) {
        const port = parseInt(matches[1], 10);
        if (port >= 1000 && port <= 65535) {
          return port;
        }
      }
    }

    return null;
  } catch (error) {
    return null;
  }
}

export function deactivate() {}

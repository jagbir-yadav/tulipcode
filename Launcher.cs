using System;
using System.IO;
using System.Diagnostics;
using System.Reflection;
[assembly: AssemblyTitle("tulipcode")]
[assembly: AssemblyProduct("tulipcode")]
class Launcher {
 [STAThread] static void Main(){
 string root=AppDomain.CurrentDomain.BaseDirectory;
 var start=new ProcessStartInfo(Path.Combine(root,@"electron\electron.exe"),"\""+Path.Combine(root,"desktop-pkg")+"\"");
 start.WorkingDirectory=root;
 start.UseShellExecute=false;
 start.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
 Process.Start(start);
 }
}

